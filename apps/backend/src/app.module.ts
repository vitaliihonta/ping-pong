import type { IncomingMessage, ServerResponse } from "node:http";
import {
  All,
  Controller,
  HttpException,
  Inject,
  Module,
  Req,
  Res,
} from "@nestjs/common";

import { APP_FILTER } from "@nestjs/core";
import { ApiBadRequestFilter } from "./api-errors.ts";
import { Competitions } from "./competition-service.ts";
import { CompetitionsController } from "./competitions.ts";
import { Database } from "./database.ts";
import { FriendshipsController } from "./friendships.ts";
import { Players, PlayersController } from "./players.ts";

@Controller("health")
class HealthController {
  @All()
  health(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      throw new HttpException({ error: "Method not allowed" }, 405);
    }

    return { status: "ok" };
  }
}

@Controller("db/health")
class DatabaseHealthController {
  constructor(@Inject(Database) private readonly database: Database) {}

  @All()
  health(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      throw new HttpException({ error: "Method not allowed" }, 405);
    }
    return this.database.health();
  }
}

@Module({
  controllers: [
    HealthController,
    DatabaseHealthController,
    PlayersController,
    FriendshipsController,
    CompetitionsController,
  ],
  providers: [
    Database,
    Competitions,
    Players,
    { provide: APP_FILTER, useClass: ApiBadRequestFilter },
  ],
})
export class AppModule {}
