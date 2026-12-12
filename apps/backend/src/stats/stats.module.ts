import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { StatsController } from "./http/stats.controller.ts";
import { StatsDao } from "./persistence/stats.dao.ts";
import { StatsService } from "./stats.service.ts";

@Module({
  imports: [DatabaseModule],
  controllers: [StatsController],
  providers: [StatsDao, StatsService],
})
export class StatsModule {}
