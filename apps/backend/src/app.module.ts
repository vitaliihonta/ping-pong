import type { IncomingMessage, ServerResponse } from "node:http";
import {
  All,
  Controller,
  HttpException,
  Module,
  Req,
  Res,
} from "@nestjs/common";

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

@Module({ controllers: [HealthController] })
export class AppModule {}
