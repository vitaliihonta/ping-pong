import { Inject, Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";
import { SpeechClient } from "../infrastructure/speech.client.ts";
import { CompetitionsService } from "./competitions.service.ts";
import type {
  VoiceCommit,
  VoicePrepare,
} from "./http/competition-voice.dto.ts";
import { matchVoiceCommand } from "./voice-commands.ts";

type VoiceScope = {
  actorId: string;
  applicationSession: string | undefined;
  competitionId: string;
  gameId: string;
};

type PreparedAction =
  | { kind: "point"; playerId: string }
  | { kind: "undo" | "redo"; targetId: string; expectedSequence: number };

function actionKey(scope: VoiceScope, input: VoiceCommit) {
  return [
    scope.actorId,
    scope.applicationSession,
    scope.competitionId,
    scope.gameId,
    input.sessionId,
    input.utteranceId,
  ].join("/");
}

@Injectable()
export class CompetitionVoiceService {
  private readonly pending = new Map<string, PreparedAction>();
  private readonly transcribing = new Set<string>();

  constructor(
    @Inject(CompetitionsService)
    private readonly competitions: CompetitionsService,
    @Inject(SpeechClient) private readonly speech: SpeechClient,
  ) {}

  async prepare(scope: VoiceScope, input: VoicePrepare, audio: Buffer) {
    const { actorId, competitionId, gameId } = scope;
    if (
      input.accountId !== actorId ||
      input.gameId !== gameId ||
      input.competitionId !== competitionId
    ) {
      throw apiError(
        403,
        "VOICE_SCOPE_CHANGED",
        "The voice session belongs to a different game or player.",
      );
    }
    const key = actionKey(scope, input);
    if (
      this.pending.has(key) ||
      this.transcribing.has(actorId) ||
      this.transcribing.size >= 24 ||
      this.pending.size >= 128
    ) {
      throw apiError(
        409,
        "VOICE_BUSY",
        "Voice scoring is still processing. Try the command again.",
      );
    }
    this.transcribing.add(actorId);
    try {
      const game = await this.competitions.voiceGame(
        actorId,
        competitionId,
        gameId,
      );
      const transcript = await this.speech.transcribe(audio, input.language);
      const command = matchVoiceCommand(
        transcript,
        input.language,
        game.players,
        input.aliases,
        input.requirePrefix,
      );
      if (!command) return { status: "unclear", transcript } as const;

      let action: PreparedAction;
      let label: string;
      if (command.kind === "point") {
        if (!game.canScore)
          return { status: "ineligible", transcript } as const;
        action = command;
        label = `Point for ${game.players.find(({ id }) => id === command.playerId)?.name ?? "player"}`;
      } else {
        const targetId = game[command.kind];
        if (!targetId || game.historyVersion !== input.historyVersion)
          return { status: "ineligible", transcript } as const;
        action = {
          kind: command.kind,
          targetId,
          expectedSequence: input.historyVersion,
        };
        label = command.kind === "undo" ? "Undo point" : "Redo point";
      }

      if (input.preview)
        return { status: "preview", transcript, label } as const;
      this.pending.set(key, action);
      setTimeout(() => this.pending.delete(key), 30_000).unref();
      return { status: "ready", label } as const;
    } finally {
      this.transcribing.delete(actorId);
    }
  }

  save(scope: VoiceScope, input: VoiceCommit) {
    const action = this.pending.get(actionKey(scope, input));
    if (!action)
      throw apiError(
        409,
        "VOICE_ACTION_EXPIRED",
        "The voice command expired. Say it again.",
      );
    const { actorId, competitionId, gameId } = scope;
    const actionId = input.utteranceId;
    return action.kind === "point"
      ? this.competitions.awardPoint(actorId, competitionId, gameId, {
          actionId,
          playerId: action.playerId,
        })
      : this.competitions.correct(actorId, competitionId, gameId, action.kind, {
          actionId,
          targetId: action.targetId,
          expectedSequence: action.expectedSequence,
        });
  }
}
