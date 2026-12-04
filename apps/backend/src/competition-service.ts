import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { apiError } from "./api-errors.ts";
import {
  type CompetitionGameRow,
  type CompetitionRow,
  closeCompetition,
  competitionQueries,
  type RosterRow,
  recordPoint,
} from "./competition-queries.ts";
import { Database } from "./infrastructure/database/database.ts";
import { queries } from "./infrastructure/database/schema.ts";
import { publicPlayer } from "./players/player.view.ts";

function competitionView(row: CompetitionRow, roster: RosterRow[]) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    organizer: publicPlayer({
      id: row.organizer_id,
      display_name: row.organizer_name,
      avatar_key: row.organizer_avatar_key,
    }),
    roster: roster.map(publicPlayer),
    createdAt: row.created_at,
    endedAt: row.ended_at,
    status: row.ended_at === null ? "open" : "ended",
  };
}

function gameView(game: CompetitionGameRow) {
  const tied =
    game.status === "in_progress" &&
    game.first_score > 0 &&
    game.first_score === game.second_score;
  return {
    id: game.id,
    competitionId: game.competition_id,
    creatorId: game.creator_id,
    createdAt: game.created_at,
    endedAt: game.ended_at,
    target: game.target,
    status: game.status,
    tied,
    winnerId: game.winner_id,
    players: [
      { id: game.first_player_id, score: game.first_score },
      { id: game.second_player_id, score: game.second_score },
    ],
  };
}

function requireCompetition(
  competition: CompetitionRow | undefined,
): CompetitionRow {
  if (!competition) {
    throw apiError(
      404,
      "COMPETITION_NOT_FOUND",
      "The competition does not exist.",
    );
  }
  return competition;
}

function requireOrganizer(competition: CompetitionRow, playerId: string) {
  if (competition.organizer_id !== playerId) {
    throw apiError(
      403,
      "NOT_COMPETITION_ORGANIZER",
      "Only the organizer can do this.",
    );
  }
}

@Injectable()
export class Competitions {
  constructor(@Inject(Database) private readonly database: Database) {}

  async detail(id: string) {
    const [[competition], roster, games] = await this.database.batch([
      competitionQueries.find(id).compile(queries),
      competitionQueries.roster(id).compile(queries),
      competitionQueries.games(id).compile(queries),
    ]);
    const saved = requireCompetition(competition);
    return {
      ...competitionView(saved, roster),
      revision: saved.revision,
      games: games.map(gameView),
    };
  }

  async list() {
    const [competitions, roster] = await this.database.batch([
      competitionQueries.list().compile(queries),
      competitionQueries.listRoster().compile(queries),
    ]);
    const members = Map.groupBy(roster, (player) => player.competition_id);
    return {
      competitions: competitions.map((competition) =>
        competitionView(competition, members.get(competition.id) ?? []),
      ),
    };
  }

  async create(
    organizerId: string,
    input: { name: string; playerIds: string[] },
  ) {
    const playerIds = input.playerIds.map((id) => id.toLowerCase());
    if (new Set(playerIds).size !== playerIds.length) {
      throw apiError(
        400,
        "INVALID_ROSTER",
        "Choose distinct players for the roster.",
      );
    }

    const id = randomUUID();
    const roster = JSON.stringify(playerIds);
    const [[created]] = await this.database.batch([
      competitionQueries
        .create(id, input.name, organizerId, new Date().toISOString(), roster)
        .compile(queries),
      competitionQueries.addRoster(id, roster).compile(queries),
    ]);
    if (!created) {
      throw apiError(
        400,
        "INVALID_ROSTER",
        "Choose registered players for the roster.",
      );
    }
    const { revision: _, ...body } = await this.detail(id);
    return body;
  }

  async createGame(
    creatorId: string,
    id: string,
    input: { firstPlayerId: string; secondPlayerId: string; target: number },
  ) {
    const [[competition], roster] = await this.database.batch([
      competitionQueries.find(id).compile(queries),
      competitionQueries.roster(id).compile(queries),
    ]);
    requireCompetition(competition);
    const firstId = input.firstPlayerId.toLowerCase();
    const secondId = input.secondPlayerId.toLowerCase();
    const rosterIds = new Set(roster.map((player) => player.id));
    if (
      firstId === secondId ||
      !rosterIds.has(firstId) ||
      !rosterIds.has(secondId)
    ) {
      throw apiError(
        400,
        "INVALID_GAME_PLAYERS",
        "Choose two distinct players from the roster.",
      );
    }

    return this.insertGame(id, creatorId, firstId, secondId, input.target);
  }

  async rematch(organizerId: string, id: string, gameId: string) {
    const [[competition], [game]] = await this.database.batch([
      competitionQueries.find(id).compile(queries),
      competitionQueries.game(id, gameId).compile(queries),
    ]);
    const savedCompetition = requireCompetition(competition);
    if (savedCompetition.ended_at !== null) {
      throw apiError(409, "COMPETITION_ENDED", "The competition has ended.");
    }
    if (!game) {
      throw apiError(
        404,
        "COMPETITION_GAME_NOT_FOUND",
        "The game does not exist in this competition.",
      );
    }
    requireOrganizer(savedCompetition, organizerId);
    if (game.status !== "finished") {
      throw apiError(
        409,
        "GAME_NOT_FINISHED",
        "Finish the game before starting a rematch.",
      );
    }
    return this.insertGame(
      id,
      organizerId,
      game.first_player_id,
      game.second_player_id,
      game.target,
    );
  }

  private async insertGame(
    competitionId: string,
    creatorId: string,
    firstId: string,
    secondId: string,
    target: number,
  ) {
    const [[game], [version]] = await this.database.batch([
      competitionQueries
        .createGame({
          id: randomUUID(),
          competitionId,
          creatorId,
          firstId,
          secondId,
          target,
          createdAt: new Date().toISOString(),
        })
        .compile(queries),
      competitionQueries.revision(competitionId).compile(queries),
    ]);
    if (!game) {
      throw apiError(409, "COMPETITION_ENDED", "The competition has ended.");
    }
    return { body: gameView(game), revision: version?.revision };
  }

  async awardPoint(
    organizerId: string,
    id: string,
    gameId: string,
    input: { playerId: string; actionId: string },
  ) {
    const [[competition], [game]] = await this.database.batch([
      competitionQueries.find(id).compile(queries),
      competitionQueries.game(id, gameId).compile(queries),
    ]);
    const savedCompetition = requireCompetition(competition);
    if (!game) {
      throw apiError(
        404,
        "COMPETITION_GAME_NOT_FOUND",
        "The game does not exist in this competition.",
      );
    }
    requireOrganizer(savedCompetition, organizerId);
    const playerId = input.playerId.toLowerCase();
    const actionId = input.actionId.toLowerCase();
    if (
      playerId !== game.first_player_id &&
      playerId !== game.second_player_id
    ) {
      throw apiError(
        400,
        "INVALID_SCORING_PLAYER",
        "Choose a player in this game.",
      );
    }

    const { action, updated, revision } = await recordPoint(this.database, {
      competitionId: id,
      gameId,
      organizerId,
      playerId,
      actionId,
    });
    if (!action || !updated) {
      throw apiError(
        409,
        "GAME_NOT_IN_PROGRESS",
        "This game is no longer in progress.",
      );
    }
    if (action.player_id !== playerId) {
      throw apiError(
        409,
        "POINT_ACTION_CONFLICT",
        "This point action was already used for a different player.",
      );
    }
    return { body: gameView(updated), revision };
  }

  async abandon(organizerId: string, id: string, gameId: string) {
    const [competition] = await this.database.query(
      competitionQueries.find(id).compile(queries),
    );
    requireOrganizer(requireCompetition(competition), organizerId);
    const [[abandoned], [current], [version]] = await this.database.batch([
      competitionQueries
        .abandonGame(id, gameId, organizerId, new Date().toISOString())
        .compile(queries),
      competitionQueries.game(id, gameId).compile(queries),
      competitionQueries.revision(id).compile(queries),
    ]);
    if (!current) {
      throw apiError(
        404,
        "COMPETITION_GAME_NOT_FOUND",
        "The game does not exist in this competition.",
      );
    }
    if (abandoned || current.status === "abandoned") {
      return {
        body: gameView(abandoned ?? current),
        revision: abandoned ? version?.revision : undefined,
      };
    }
    throw apiError(
      409,
      "GAME_NOT_IN_PROGRESS",
      "This game is no longer in progress.",
    );
  }

  async end(organizerId: string, id: string) {
    const [competition] = await this.database.query(
      competitionQueries.find(id).compile(queries),
    );
    requireOrganizer(requireCompetition(competition), organizerId);
    const revision = await closeCompetition(this.database, id, organizerId);
    const { revision: _, ...body } = await this.detail(id);
    return { body, revision };
  }
}
