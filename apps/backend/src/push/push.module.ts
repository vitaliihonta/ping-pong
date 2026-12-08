import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { PushClient } from "../infrastructure/push.client.ts";
import { PlayersModule } from "../players/players.module.ts";
import { PushController } from "./http/push.controller.ts";
import { PushDao } from "./persistence/push.dao.ts";
import { PushService } from "./push.service.ts";

@Module({
  imports: [DatabaseModule, PlayersModule],
  controllers: [PushController],
  providers: [PushDao, PushService, PushClient],
  exports: [PushService],
})
export class PushModule {}
