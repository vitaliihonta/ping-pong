import type { ServerResponse } from "node:http";
import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import { apiError, apiValidation } from "../../api-errors.ts";
import { identityHeader } from "../../identity.ts";
import { PlayersService } from "../../players/players.service.ts";
import {
  type ApplicationRequest,
  applicationSessionId,
} from "../../sessions/http/application-session.guard.ts";
import { CompetitionVoiceService } from "../competition-voice.service.ts";
// biome-ignore lint/style/useImportType: Nest uses the save DTO at runtime for validation.
import { VoiceCommit, VoicePrepare } from "./competition-voice.dto.ts";
import { replyWithRevision } from "./competitions.controller.ts";

const maxMetadata = 4096;
const maxClip = 44 + 6 * 16000 * 2;

function unpack(body: unknown) {
  const invalid = () =>
    apiError(400, "INVALID_VOICE_CLIP", "Provide a valid voice clip.");
  if (!Buffer.isBuffer(body) || body.length <= 48) throw invalid();
  const size = body.readUInt32BE();
  const end = 4 + size;
  if (
    size === 0 ||
    size > maxMetadata ||
    body.length - end <= 44 ||
    body.length - end > maxClip
  )
    throw invalid();
  try {
    return {
      metadata: JSON.parse(body.toString("utf8", 4, end)) as unknown,
      audio: body.subarray(end),
    };
  } catch {
    throw invalid();
  }
}

@Controller("competitions/:id/games/:gameId/voice")
export class CompetitionVoiceController {
  constructor(
    @Inject(PlayersService) private readonly players: PlayersService,
    @Inject(CompetitionVoiceService)
    private readonly voice: CompetitionVoiceService,
  ) {}

  @Post("prepare")
  @HttpCode(200)
  async prepare(
    @Headers(identityHeader) identity: string | undefined,
    @Req() request: ApplicationRequest,
    @Param("id") competitionId: string,
    @Param("gameId") gameId: string,
    @Body() body: unknown,
  ) {
    const actor = await this.players.require(identity);
    const { metadata, audio } = unpack(body);
    const input: VoicePrepare = await apiValidation.transform(metadata, {
      type: "body",
      metatype: VoicePrepare,
    });
    return this.voice.prepare(
      {
        actorId: actor.id,
        applicationSession: request[applicationSessionId],
        competitionId,
        gameId,
      },
      input,
      audio,
    );
  }

  @Post("save")
  @HttpCode(200)
  async save(
    @Headers(identityHeader) identity: string | undefined,
    @Req() request: ApplicationRequest,
    @Param("id") competitionId: string,
    @Param("gameId") gameId: string,
    @Body() input: VoiceCommit,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      competitionId,
      await this.voice.save(
        {
          actorId: actor.id,
          applicationSession: request[applicationSessionId],
          competitionId,
          gameId,
        },
        input,
      ),
    );
  }
}
