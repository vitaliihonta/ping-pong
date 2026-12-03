import { randomUUID } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
} from "class-validator";
import { apiError } from "./api-errors.ts";
import {
  type CompetitionGameRow,
  type CompetitionRow,
  competitionQueries,
  type RosterRow,
} from "./competition-queries.ts";
import { Database } from "./database.ts";
import { identityHeader, Players, publicPlayer } from "./players.ts";
import { queries } from "./queries.ts";

class NewCompetition {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Enter a competition name." })
  @IsNotEmpty({ message: "Enter a competition name." })
  name!: string;

  @IsArray()
  @ArrayMinSize(2)
  @IsUUID("4", { each: true })
  playerIds!: string[];
}

class NewCompetitionGame {
  @IsUUID("4")
  firstPlayerId!: string;

  @IsUUID("4")
  secondPlayerId!: string;

  @IsIn([11, 21])
  target!: number;
}

class AwardPoint {
  @IsUUID("4")
  playerId!: string;

  @IsUUID("4")
  actionId!: string;
}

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

@Controller("competitions")
export class CompetitionsController {
  constructor(
    @Inject(Players) private readonly players: Players,
    @Inject(Database) private readonly database: Database,
  ) {}

  private async readDetail(id: string) {
    const [[competition], roster, games] = await this.database.batch([
      competitionQueries.find(id).compile(queries),
      competitionQueries.roster(id).compile(queries),
      competitionQueries.games(id).compile(queries),
    ]);
    return {
      ...competitionView(requireCompetition(competition), roster),
      games: games.map(gameView),
    };
  }

  @Get()
  async list(@Headers(identityHeader) identity: string | undefined) {
    await this.players.require(identity);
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

  @Get(":id")
  async detail(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
  ) {
    await this.players.require(identity);
    return this.readDetail(id);
  }

  @Post()
  async create(
    @Headers(identityHeader) identity: string | undefined,
    @Body() input: NewCompetition,
  ) {
    const organizer = await this.players.require(identity);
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
        .create(id, input.name, organizer.id, new Date().toISOString(), roster)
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
    return this.readDetail(id);
  }

  @Post(":id/games")
  async createGame(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Body() input: NewCompetitionGame,
  ) {
    const creator = await this.players.require(identity);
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

    return this.insertGame(id, creator.id, firstId, secondId, input.target);
  }

  @Post(":id/games/:gameId/rematch")
  async rematch(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
  ) {
    const organizer = await this.players.require(identity);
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
    requireOrganizer(savedCompetition, organizer.id);
    if (game.status !== "finished") {
      throw apiError(
        409,
        "GAME_NOT_FINISHED",
        "Finish the game before starting a rematch.",
      );
    }
    return this.insertGame(
      id,
      organizer.id,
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
    const [game] = await this.database.query(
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
    );
    if (!game) {
      throw apiError(409, "COMPETITION_ENDED", "The competition has ended.");
    }
    return gameView(game);
  }

  @Post(":id/games/:gameId/points")
  @HttpCode(200)
  async awardPoint(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
    @Body() input: AwardPoint,
  ) {
    const organizer = await this.players.require(identity);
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
    requireOrganizer(savedCompetition, organizer.id);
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

    const [, , [action], [updated]] = await this.database.batch([
      competitionQueries
        .addPointAction({
          competitionId: id,
          gameId,
          organizerId: organizer.id,
          playerId,
          actionId,
        })
        .compile(queries),
      competitionQueries.applyPoint(gameId, playerId).compile(queries),
      competitionQueries.pointAction(gameId, actionId).compile(queries),
      competitionQueries.game(id, gameId).compile(queries),
    ]);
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
    return gameView(updated);
  }

  @Post(":id/games/:gameId/abandon")
  @HttpCode(200)
  async abandon(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
  ) {
    const organizer = await this.players.require(identity);
    const [competition] = await this.database.query(
      competitionQueries.find(id).compile(queries),
    );
    requireOrganizer(requireCompetition(competition), organizer.id);
    const [[abandoned], [current]] = await this.database.batch([
      competitionQueries
        .abandonGame(id, gameId, organizer.id, new Date().toISOString())
        .compile(queries),
      competitionQueries.game(id, gameId).compile(queries),
    ]);
    if (!current) {
      throw apiError(
        404,
        "COMPETITION_GAME_NOT_FOUND",
        "The game does not exist in this competition.",
      );
    }
    if (abandoned || current.status === "abandoned") {
      return gameView(abandoned ?? current);
    }
    throw apiError(
      409,
      "GAME_NOT_IN_PROGRESS",
      "This game is no longer in progress.",
    );
  }

  @Post(":id/end")
  @HttpCode(200)
  async end(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
  ) {
    const organizer = await this.players.require(identity);
    const [competition] = await this.database.query(
      competitionQueries.find(id).compile(queries),
    );
    requireOrganizer(requireCompetition(competition), organizer.id);
    await this.database.batch([
      competitionQueries
        .end(id, organizer.id, new Date().toISOString())
        .compile(queries),
      competitionQueries.abandonGames(id).compile(queries),
    ]);
    return this.readDetail(id);
  }
}
