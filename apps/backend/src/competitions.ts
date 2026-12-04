import type { ServerResponse } from "node:http";
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Res,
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
import { Competitions } from "./competition-service.ts";
import { identityHeader } from "./identity.ts";
import { PlayersService } from "./players/players.service.ts";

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

function replyWithRevision<T>(
  response: ServerResponse,
  competitionId: string,
  result: { body: T; revision: number | undefined },
) {
  if (result.revision !== undefined) {
    response.setHeader("X-Ping-Pong-Competition-Id", competitionId);
    response.setHeader(
      "X-Ping-Pong-Competition-Revision",
      String(result.revision),
    );
  }
  return result.body;
}

@Controller("competitions")
export class CompetitionsController {
  constructor(
    @Inject(PlayersService) private readonly players: PlayersService,
    @Inject(Competitions) private readonly competitions: Competitions,
  ) {}

  @Get()
  async list(@Headers(identityHeader) identity: string | undefined) {
    await this.players.require(identity);
    return this.competitions.list();
  }

  @Get(":id")
  async detail(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
  ) {
    await this.players.require(identity);
    return this.competitions.detail(id);
  }

  @Post()
  async create(
    @Headers(identityHeader) identity: string | undefined,
    @Body() input: NewCompetition,
  ) {
    const actor = await this.players.require(identity);
    return this.competitions.create(actor.id, input);
  }

  @Post(":id/games")
  async createGame(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Body() input: NewCompetitionGame,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      id,
      await this.competitions.createGame(actor.id, id, input),
    );
  }

  @Post(":id/games/:gameId/rematch")
  async rematch(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      id,
      await this.competitions.rematch(actor.id, id, gameId),
    );
  }

  @Post(":id/games/:gameId/points")
  @HttpCode(200)
  async awardPoint(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
    @Body() input: AwardPoint,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      id,
      await this.competitions.awardPoint(actor.id, id, gameId, input),
    );
  }

  @Post(":id/games/:gameId/abandon")
  @HttpCode(200)
  async abandon(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("gameId") gameId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      id,
      await this.competitions.abandon(actor.id, id, gameId),
    );
  }

  @Post(":id/end")
  @HttpCode(200)
  async end(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const actor = await this.players.require(identity);
    return replyWithRevision(
      response,
      id,
      await this.competitions.end(actor.id, id),
    );
  }
}
