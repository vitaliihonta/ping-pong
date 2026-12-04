import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { identityHeader } from "../../identity.ts";
import { PlayersService } from "../../players/players.service.ts";
import { GameInvitationsService } from "../game-invitations.service.ts";

@Controller("game-invitations")
export class GameInvitationsController {
  constructor(
    @Inject(PlayersService) private readonly players: PlayersService,
    @Inject(GameInvitationsService)
    private readonly invitations: GameInvitationsService,
  ) {}

  @Get()
  async list(@Headers(identityHeader) identity: string | undefined) {
    const actor = await this.players.require(identity);
    return this.invitations.list(actor.id);
  }

  @Post(":id/acknowledge")
  @HttpCode(200)
  async acknowledge(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id", new ParseUUIDPipe({ version: "4" })) id: string,
  ) {
    const actor = await this.players.require(identity);
    await this.invitations.acknowledge(actor.id, id);
    return { acknowledged: true };
  }
}
