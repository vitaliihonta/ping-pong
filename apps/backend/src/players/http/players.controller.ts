import type { ServerResponse } from "node:http";
import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Post,
  Res,
} from "@nestjs/common";
import { identityHeader } from "../../identity.ts";
import { PlayersService } from "../players.service.ts";
// biome-ignore lint/style/useImportType: Nest needs the DTO at runtime for validation metadata.
import { Registration } from "./registration.dto.ts";

@Controller()
export class PlayersController {
  constructor(
    @Inject(PlayersService) private readonly players: PlayersService,
  ) {}

  @Get("me")
  me(@Headers(identityHeader) identity: string | undefined) {
    return this.players.me(identity);
  }

  @Post("players")
  async register(
    @Headers(identityHeader) identity: string | undefined,
    @Body() registration: Registration,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { player, created } = await this.players.register(
      identity,
      registration,
    );
    response.statusCode = created ? 201 : 200;
    return { player };
  }

  @Get("players")
  list(@Headers(identityHeader) identity: string | undefined) {
    return this.players.list(identity);
  }
}
