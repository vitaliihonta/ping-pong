import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";
import { verifiedEmail } from "../identity.ts";
import { PlayersService } from "../players/players.service.ts";
import { SessionsDao } from "./persistence/sessions.dao.ts";

const sessionLifetime = 7 * 24 * 60 * 60;
const registrationLifetime = 10 * 60;
const nowSeconds = () => Math.floor(Date.now() / 1000);
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

function registrationRequired() {
  return apiError(
    401,
    "REGISTRATION_GRANT_REQUIRED",
    "Sign in again to register.",
  );
}

@Injectable()
export class SessionBootstrapService {
  constructor(
    @Inject(PlayersService) private readonly players: PlayersService,
    @Inject(SessionsDao) private readonly sessions: SessionsDao,
  ) {}

  async bootstrap(identity: string | undefined) {
    const email = verifiedEmail(identity);
    const { player } = await this.players.me(email);
    if (player) {
      const { record, refreshToken } = this.newSession(player.id);
      await this.sessions.create(record);
      return {
        kind: "session" as const,
        player,
        session: record.id,
        refreshToken,
        expiresAt: record.expiresAt,
      };
    }

    const registrationToken = randomBytes(32).toString("base64url");
    const now = nowSeconds();
    const expiresAt = now + registrationLifetime;
    await this.sessions.createRegistrationGrant(
      digest(registrationToken),
      email,
      now,
      expiresAt,
    );
    return {
      kind: "registration" as const,
      email,
      registrationToken,
      expiresAt,
    };
  }

  async registrationProfile(token: string | undefined) {
    return this.players.me(await this.registrationEmail(token));
  }

  async register(token: string | undefined, displayName: string) {
    const email = await this.registrationEmail(token);
    const name = displayName.trim();
    if (!name) throw apiError(400, "INVALID_INPUT", "Enter a display name.");
    const { player } = await this.players.register(email, {
      email,
      displayName: name,
    });
    const { record, refreshToken } = this.newSession(player.id);
    if (
      !token ||
      !(await this.sessions.completeRegistration(digest(token), record))
    ) {
      throw registrationRequired();
    }
    return {
      kind: "session" as const,
      player,
      session: record.id,
      refreshToken,
      expiresAt: record.expiresAt,
    };
  }

  private async registrationEmail(token: string | undefined) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token))
      throw registrationRequired();
    const email = await this.sessions.findRegistrationEmail(
      digest(token),
      nowSeconds(),
    );
    if (!email) throw registrationRequired();
    return email;
  }

  private newSession(playerId: string) {
    const refreshToken = randomBytes(32).toString("base64url");
    const issuedAt = nowSeconds();
    return {
      refreshToken,
      record: {
        id: randomUUID(),
        playerId,
        refreshDigest: digest(refreshToken),
        issuedAt,
        expiresAt: issuedAt + sessionLifetime,
      },
    };
  }
}
