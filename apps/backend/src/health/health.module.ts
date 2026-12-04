import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { DatabaseHealthController } from "./database-health.controller.ts";
import { HealthController } from "./health.controller.ts";

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, DatabaseHealthController],
})
export class HealthModule {}
