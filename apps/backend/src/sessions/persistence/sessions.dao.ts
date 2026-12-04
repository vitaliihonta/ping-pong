import { Inject, Injectable } from "@nestjs/common";
import { sql } from "kysely";
import { Database } from "../../infrastructure/database/database.ts";
import { queries } from "../../infrastructure/database/schema.ts";

type Session = {
  id: string;
  playerId: string;
  issuedAt: number;
  expiresAt: number;
};

const sessionFields = sql`
  id, player_id AS playerId, issued_at AS issuedAt, expires_at AS expiresAt`;

const activeSession = (id: string, now: number) => sql`
  id = ${id} AND issued_at <= ${now} AND expires_at > ${now} AND revoked_at IS NULL`;

@Injectable()
export class SessionsDao {
  constructor(@Inject(Database) private readonly database: Database) {}

  async create(session: Session & { refreshDigest: string }) {
    await this.database.query(
      sql`
        INSERT INTO application_sessions (id, player_id, refresh_digest, issued_at, expires_at)
        VALUES (${session.id}, ${session.playerId}, ${session.refreshDigest}, ${session.issuedAt}, ${session.expiresAt})
      `.compile(queries),
    );
  }

  async findActive(id: string, now: number) {
    const [session] = await this.database.query(
      sql<Session>`
        SELECT ${sessionFields} FROM application_sessions WHERE ${activeSession(id, now)}
      `.compile(queries),
    );
    return session;
  }

  async rotate(
    id: string,
    currentDigest: string,
    nextDigest: string,
    now: number,
  ) {
    const [session] = await this.database.query(
      sql<Session>`
        UPDATE application_sessions SET refresh_digest = ${nextDigest}
        WHERE ${activeSession(id, now)} AND refresh_digest = ${currentDigest}
          AND refresh_digest <> ${nextDigest}
          AND NOT EXISTS (
            SELECT 1 FROM application_session_consumed_tokens
            WHERE session_id = ${id} AND refresh_digest = ${nextDigest}
          )
        RETURNING ${sessionFields}
      `.compile(queries),
    );
    return session;
  }

  async revoke(id: string, now: number) {
    await this.database.query(
      sql`
        UPDATE application_sessions SET revoked_at = ${now}
        WHERE ${activeSession(id, now)}
      `.compile(queries),
    );
  }
}
