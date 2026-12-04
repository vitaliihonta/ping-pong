import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { AvatarsService } from "./avatars.service.ts";
import { AvatarsController } from "./http/avatars.controller.ts";
import { PlayersController } from "./http/players.controller.ts";
import { PlayersDao } from "./persistence/players.dao.ts";
import { PlayersService } from "./players.service.ts";

@Module({
  imports: [DatabaseModule],
  controllers: [PlayersController, AvatarsController],
  providers: [PlayersDao, PlayersService, AvatarsService],
  exports: [PlayersService],
})
export class PlayersModule {}
