import { queryOptions } from "@tanstack/react-query";
import type { Player } from "@/entities/player/api";
import { request } from "@/shared/api/request";

export type Game = {
  id: string;
  creator: Player;
  opponent: Player;
  startedAt: string;
} & (
  | { status: "open"; closedAt: null; finalScore: null }
  | {
      status: "closed";
      closedAt: string;
      finalScore: { creator: number; opponent: number };
    }
);

export const gamesQuery = queryOptions({
  queryKey: ["games"],
  queryFn: ({ signal }) => request<{ games: Game[] }>("games", { signal }),
});

export const gameQuery = (id: string) =>
  queryOptions({
    queryKey: ["game", id],
    queryFn: ({ signal }) =>
      request<Game>(`games/${encodeURIComponent(id)}`, { signal }),
  });

export function startGame(opponentPlayerId: string) {
  return request<Game>("games", { body: { opponentPlayerId } });
}

export function closeGame(
  id: string,
  body: { creatorScore: number; opponentScore: number },
) {
  return request<Game>(`games/${encodeURIComponent(id)}/close`, { body });
}
