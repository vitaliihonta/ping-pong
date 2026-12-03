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
import { IsInt, IsUUID, Max, Min } from "class-validator";
import type { InferResult } from "kysely";

import { apiError } from "./api-errors.ts";
import { Database } from "./database.ts";
import { identityHeader, Players } from "./players.ts";
import { queriesFor } from "./queries.ts";

class NewGame {
  @IsUUID("4")
  opponentPlayerId!: string;
}

class FinalScore {
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  creatorScore!: number;

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  opponentScore!: number;
}

function gameView(
  row: InferResult<ReturnType<typeof queriesFor.findGame>>[number],
) {
  const closed = row.closed_at !== null;
  return {
    id: row.id,
    status: closed ? "closed" : "open",
    creator: {
      id: row.creator_player_id,
      displayName: row.creator_display_name,
    },
    opponent: {
      id: row.opponent_player_id,
      displayName: row.opponent_display_name,
    },
    startedAt: row.started_at,
    closedAt: row.closed_at,
    finalScore: closed
      ? { creator: row.creator_score, opponent: row.opponent_score }
      : null,
  };
}

@Controller("games")
export class GamesController {
  constructor(
    @Inject(Players) private readonly players: Players,
    @Inject(Database) private readonly database: Database,
  ) {}

  private async find(id: string) {
    const [game] = await this.database.query(
      queriesFor.findGame({ id }).compile(),
    );
    if (!game) {
      throw apiError(404, "GAME_NOT_FOUND", "The game does not exist.");
    }
    return game;
  }

  @Post()
  async create(
    @Headers(identityHeader) identity: string | undefined,
    @Body() game: NewGame,
  ) {
    const creator = await this.players.require(identity);
    const opponentId = game.opponentPlayerId.toLowerCase();
    if (creator.id === opponentId) {
      throw apiError(
        400,
        "INVALID_OPPONENT",
        "Choose another player as your opponent.",
      );
    }
    const [opponent] = await this.database.query(
      queriesFor.findPlayerById({ id: opponentId }).compile(),
    );
    if (!opponent) {
      throw apiError(404, "OPPONENT_NOT_FOUND", "The opponent does not exist.");
    }

    const id = randomUUID();
    await this.database.query(
      queriesFor
        .createGame({
          id,
          creatorId: creator.id,
          opponentId,
          startedAt: new Date().toISOString(),
        })
        .compile(),
    );
    return gameView(await this.find(id));
  }

  @Get()
  async list(@Headers(identityHeader) identity: string | undefined) {
    await this.players.require(identity);
    const rows = await this.database.query(queriesFor.listGames().compile());
    return { games: rows.map(gameView) };
  }

  @Get(":id")
  async detail(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
  ) {
    await this.players.require(identity);
    return gameView(await this.find(id));
  }

  @Post(":id/close")
  @HttpCode(200)
  async close(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Body() scores: FinalScore,
  ) {
    const creator = await this.players.require(identity);
    const game = await this.find(id);
    if (game.creator_player_id !== creator.id) {
      throw apiError(
        403,
        "NOT_GAME_CREATOR",
        "Only the creator can close this game.",
      );
    }

    // If another request closes the game first, compare against its saved result.
    let saved = game;
    if (game.closed_at === null) {
      await this.database.query(
        queriesFor
          .closeGame({
            id,
            creatorId: creator.id,
            creatorScore: scores.creatorScore,
            opponentScore: scores.opponentScore,
            closedAt: new Date().toISOString(),
          })
          .compile(),
      );
      saved = await this.find(id);
    }

    if (
      saved.creator_score !== scores.creatorScore ||
      saved.opponent_score !== scores.opponentScore
    ) {
      throw apiError(
        409,
        "SCORE_CONFLICT",
        "The game was closed with a different score.",
      );
    }
    return gameView(saved);
  }
}
