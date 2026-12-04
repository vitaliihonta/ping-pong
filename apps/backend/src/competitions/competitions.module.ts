import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { PlayersModule } from "../players/players.module.ts";
import { CompetitionsService } from "./competitions.service.ts";
import { CompetitionsController } from "./http/competitions.controller.ts";
import { CompetitionsDao } from "./persistence/competitions.dao.ts";

@Module({
  imports: [DatabaseModule, PlayersModule],
  controllers: [CompetitionsController],
  providers: [CompetitionsDao, CompetitionsService],
})
export class CompetitionsModule {}
