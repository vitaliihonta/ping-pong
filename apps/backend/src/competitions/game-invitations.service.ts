import { Inject, Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";
import { GameInvitationsDao } from "./persistence/game-invitations.dao.ts";

@Injectable()
export class GameInvitationsService {
  constructor(
    @Inject(GameInvitationsDao) private readonly dao: GameInvitationsDao,
  ) {}

  async list(recipientId: string) {
    return { invitations: await this.dao.listPending(recipientId) };
  }

  async acknowledge(recipientId: string, id: string) {
    if (!(await this.dao.acknowledge(recipientId, id))) {
      throw apiError(
        404,
        "GAME_INVITATION_NOT_FOUND",
        "The invitation does not exist.",
      );
    }
  }
}
