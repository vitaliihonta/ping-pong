import { Inject, Injectable } from "@nestjs/common";
import { appSessionRequired, verifyAccessToken } from "./access-token.ts";
import { SessionsDao } from "./persistence/sessions.dao.ts";
import { nowSeconds } from "./session-clock.ts";

@Injectable()
export class ApplicationSessionsService {
  constructor(@Inject(SessionsDao) private readonly sessions: SessionsDao) {}

  async authorize(token: string | undefined, now = nowSeconds()) {
    if (!token) throw appSessionRequired();
    const claims = verifyAccessToken(token, now);
    const session = await this.sessions.findActiveIdentity(claims.id, now);
    if (!session || session.playerId !== claims.playerId)
      throw appSessionRequired();
    return {
      ...session,
      expiresAt: Math.min(claims.expiresAt, session.expiresAt),
    };
  }

  async signOut(token: string | undefined, now = nowSeconds()) {
    const session = await this.authorize(token, now);
    await this.sessions.revoke(session.id, now);
  }
}
