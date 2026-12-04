import { Module } from "@nestjs/common";
import { Competitions } from "../competition-service.ts";
import { CompetitionsController } from "../competitions.ts";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { PlayersModule } from "../players/players.module.ts";

@Module({
  imports: [DatabaseModule, PlayersModule],
  controllers: [CompetitionsController],
  providers: [Competitions],
})
export class CompetitionsModule {}
