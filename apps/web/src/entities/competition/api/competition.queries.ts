import {
  type QueryClient,
  queryOptions,
  replaceEqualDeep,
} from "@tanstack/react-query";
import type { Competition } from "../model/competition";
import { fetchCompetition, fetchCompetitions } from "./competition.client";

export const competitionsQuery = queryOptions({
  queryKey: ["competitions"],
  queryFn: ({ signal }) => fetchCompetitions(signal),
});

const competitionKey = (id: string, viewerId: string) => [
  "competition",
  id,
  viewerId,
];
const latestHints = new WeakMap<object, number>();

export class CompetitionSnapshotPending extends Error {}

export function noteCompetitionRevision(
  client: QueryClient,
  id: string,
  viewerId: string,
  revision: number,
) {
  const query = client
    .getQueryCache()
    .find({ queryKey: competitionKey(id, viewerId), exact: true });
  if (query)
    latestHints.set(query, Math.max(revision, latestHints.get(query) ?? 0));
}

export const competitionQuery = (id: string, viewerId: string) =>
  queryOptions({
    queryKey: competitionKey(id, viewerId),
    queryFn: async ({ client, signal, queryKey }) => {
      const snapshot = await fetchCompetition(id, signal);
      const query = client.getQueryCache().find({ queryKey, exact: true });
      const minimum = query ? latestHints.get(query) : undefined;
      if (minimum !== undefined && (snapshot.revision ?? 0) < minimum) {
        throw new CompetitionSnapshotPending(
          "Waiting for the latest saved competition.",
        );
      }
      return snapshot;
    },
    structuralSharing: (previous, incoming) => {
      const current = previous as Competition | undefined;
      const snapshot = incoming as Competition;
      if (
        current &&
        ((current.revision ?? 0) > (snapshot.revision ?? 0) ||
          (current.status === "ended" && snapshot.status === "open"))
      )
        return current;
      if (!current || snapshot.status === "ended")
        return replaceEqualDeep(current, snapshot);
      const games = new Map(snapshot.games.map((game) => [game.id, game]));
      for (const saved of current.games) {
        const incoming = games.get(saved.id);
        if (
          !incoming ||
          saved.status !== "in_progress" ||
          saved.players.some(
            ({ id, score }) =>
              (incoming.players.find((player) => player.id === id)?.score ??
                -1) < score,
          )
        ) {
          games.set(saved.id, saved);
        }
      }
      return replaceEqualDeep(current, {
        ...snapshot,
        games: [...games.values()],
      });
    },
  });
