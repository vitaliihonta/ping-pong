import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { Players, PlayersController } from "../players.ts";

@Module({
  imports: [DatabaseModule],
  controllers: [PlayersController],
  providers: [Players],
  exports: [Players],
})
export class PlayersModule {}
