import {
  type QueryClient,
  queryOptions,
  replaceEqualDeep,
} from "@tanstack/react-query";
import type { Player } from "@/entities/player/api";
import { request } from "@/shared/api/request";

export type CompetitionGame = {
  id: string;
  competitionId: string;
  target: 11 | 21;
  createdAt: string;
  endedAt: string | null;
  players: { id: string; score: number }[];
  tied: boolean;
} & (
  | { status: "in_progress" | "abandoned"; winnerId: null }
  | { status: "finished"; winnerId: string }
);

type CompetitionSummary = {
  id: string;
  name: string;
  type: "free-form";
  organizer: Player;
  roster: Player[];
  createdAt: string;
} & ({ status: "open"; endedAt: null } | { status: "ended"; endedAt: string });

export type Competition = CompetitionSummary & {
  games: CompetitionGame[];
  revision?: number;
};

export type PointAction = { playerId: string; actionId: string };

export const competitionHref = (id: string) =>
  `/competitions/${encodeURIComponent(id)}`;

const competitionPath = (id: string) => competitionHref(id).slice(1);

export const competitionGameHref = (id: string, gameId: string) =>
  `${competitionHref(id)}/games/${encodeURIComponent(gameId)}`;

export const competitionsQuery = queryOptions({
  queryKey: ["competitions"],
  queryFn: ({ signal }) =>
    request<{ competitions: CompetitionSummary[] }>("competitions", { signal }),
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
      const snapshot = await request<Competition>(competitionPath(id), {
        signal,
      });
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

export function createCompetition(body: { name: string; playerIds: string[] }) {
  return request<Competition>("competitions", { body });
}

export function createCompetitionGame(
  id: string,
  body: { firstPlayerId: string; secondPlayerId: string; target: 11 | 21 },
) {
  return request<CompetitionGame>(`${competitionPath(id)}/games`, { body });
}

export function createRematch(id: string, gameId: string) {
  return request<CompetitionGame>(
    `${competitionGameHref(id, gameId).slice(1)}/rematch`,
    { body: {} },
  );
}

export function awardPoint(id: string, gameId: string, body: PointAction) {
  return request<CompetitionGame>(
    `${competitionGameHref(id, gameId).slice(1)}/points`,
    { body },
  );
}

export function endCompetition(id: string) {
  return request<Competition>(`${competitionPath(id)}/end`, { body: {} });
}

export function displayName(competition: CompetitionSummary, playerId: string) {
  return (
    competition.roster.find((player) => player.id === playerId)?.displayName ??
    "Player"
  );
}

export function gameResult(competition: Competition, game: CompetitionGame) {
  switch (game.status) {
    case "finished":
      return `${displayName(competition, game.winnerId)} won`;
    case "abandoned":
      return "Abandoned";
    case "in_progress":
      return game.tied ? "Tied" : "In progress";
  }
}

export function abandonGame(id: string, gameId: string) {
  return request<CompetitionGame>(
    `${competitionGameHref(id, gameId).slice(1)}/abandon`,
    { body: {} },
  );
}
