import { request } from "@/shared/api/request";
import { competitionGameHref } from "./competition.client";

type GameHistory = {
  gameId: string;
  historyVersion: number;
  rallies: { playerId: string; scores: Record<string, number> }[];
};

export function fetchGameHistory(
  id: string,
  gameId: string,
  signal: AbortSignal,
) {
  return request<GameHistory>(
    `${competitionGameHref(id, gameId).slice(1)}/history`,
    { signal },
  );
}
