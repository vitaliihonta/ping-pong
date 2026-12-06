import type { CompetitionGame } from "@/entities/competition";
import { request } from "@/shared/api/request";

export type VoiceLanguage = "en" | "uk" | "cs";

export type VoiceSettings = {
  language: VoiceLanguage;
  requirePrefix: boolean;
  aliases: { playerId: string; names: string }[];
};

type VoiceGame = { accountId: string; competitionId: string; gameId: string };
type VoiceAction = { sessionId: string; utteranceId: string };

type PreparedVoice =
  | { status: "ready"; label: string }
  | { status: "preview"; transcript: string; label: string }
  | { status: "unclear" | "ineligible"; transcript: string };

function path(game: VoiceGame, step: "prepare" | "save") {
  return `competitions/${game.competitionId}/games/${game.gameId}/voice/${step}`;
}

export function prepareVoice(
  game: VoiceGame,
  metadata: VoiceAction &
    VoiceSettings & { historyVersion: number; preview: boolean },
  audio: ArrayBuffer,
  signal: AbortSignal,
) {
  const json = new TextEncoder().encode(
    JSON.stringify({ ...game, ...metadata }),
  );
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, json.byteLength);
  return request<PreparedVoice>(path(game, "prepare"), {
    signal,
    voice: new Blob([length.buffer as ArrayBuffer, json, audio]),
  });
}

export function saveVoice(
  game: VoiceGame,
  action: VoiceAction,
  signal: AbortSignal,
) {
  return request<CompetitionGame>(path(game, "save"), { signal, body: action });
}
