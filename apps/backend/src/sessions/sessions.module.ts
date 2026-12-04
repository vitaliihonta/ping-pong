import { Module } from "@nestjs/common";
import { DatabaseModule } from "../infrastructure/database/database.module.ts";
import { PlayersModule } from "../players/players.module.ts";
import { SessionsDao } from "./persistence/sessions.dao.ts";
import { SessionBootstrapService } from "./session-bootstrap.service.ts";

@Module({
  imports: [DatabaseModule, PlayersModule],
  providers: [SessionsDao, SessionBootstrapService],
  exports: [SessionBootstrapService],
})
export class SessionsModule {}
