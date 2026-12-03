import { queryOptions } from "@tanstack/react-query";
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

export type Competition = CompetitionSummary & { games: CompetitionGame[] };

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

export const competitionQuery = (id: string) =>
  queryOptions({
    queryKey: ["competition", id],
    queryFn: ({ signal }) =>
      request<Competition>(competitionPath(id), { signal }),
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
