import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { SpeechClient } from "../infrastructure/speech.client.ts";
import { PlayersModule } from "../players/players.module.ts";
import { PushModule } from "../push/push.module.ts";
import { CompetitionVoiceService } from "./competition-voice.service.ts";
import { CompetitionsService } from "./competitions.service.ts";
import { GameInvitationsService } from "./game-invitations.service.ts";
import { CompetitionVoiceController } from "./http/competition-voice.controller.ts";
import { CompetitionsController } from "./http/competitions.controller.ts";
import { GameInvitationsController } from "./http/game-invitations.controller.ts";
import { CompetitionsDao } from "./persistence/competitions.dao.ts";
import { GameInvitationsDao } from "./persistence/game-invitations.dao.ts";

@Module({
  imports: [DatabaseModule, PlayersModule, PushModule],
  controllers: [
    CompetitionsController,
    GameInvitationsController,
    CompetitionVoiceController,
  ],
  providers: [
    CompetitionsDao,
    CompetitionsService,
    GameInvitationsDao,
    GameInvitationsService,
    CompetitionVoiceService,
    SpeechClient,
  ],
})
export class CompetitionsModule {}
