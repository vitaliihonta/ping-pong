import { queryOptions } from "@tanstack/react-query";
import { fetchGameHistory } from "./game-history.client";

export function gameHistoryQuery(
  viewerId: string,
  competitionId: string,
  gameId: string,
  historyVersion: number | undefined,
) {
  return queryOptions({
    queryKey: ["game-history", viewerId, competitionId, gameId, historyVersion],
    enabled: historyVersion !== undefined,
    queryFn: async ({ signal }) => {
      const saved = await fetchGameHistory(competitionId, gameId, signal);
      if (
        saved.gameId !== gameId ||
        saved.historyVersion < (historyVersion ?? 0)
      ) {
        throw new Error("The matching game history is unavailable.");
      }
      return saved;
    },
  });
}
