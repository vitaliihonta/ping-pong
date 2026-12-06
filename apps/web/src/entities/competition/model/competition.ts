import type { Player } from "@/entities/player";

export type CompetitionGame = {
  id: string;
  creatorId: string;
  competitionId: string;
  target: 11 | 21;
  createdAt: string;
  endedAt: string | null;
  rematchOfId?: string | null;
  createdRevision?: number | null;
  players: { id: string; score: number }[];
  tied: boolean;
} & (
  | { status: "in_progress" | "abandoned"; winnerId: null }
  | { status: "finished"; winnerId: string }
);

export type CompetitionSummary = {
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
