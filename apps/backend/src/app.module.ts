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

import { Database } from "./database.ts";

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
  controllers: [HealthController, DatabaseHealthController],
  providers: [Database],
})
export class AppModule {}
