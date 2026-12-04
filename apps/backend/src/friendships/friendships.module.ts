import { Module } from "@nestjs/common";
import { FriendshipsController } from "../friendships.ts";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { PlayersModule } from "../players/players.module.ts";

@Module({
  imports: [DatabaseModule, PlayersModule],
  controllers: [FriendshipsController],
})
export class FriendshipsModule {}
