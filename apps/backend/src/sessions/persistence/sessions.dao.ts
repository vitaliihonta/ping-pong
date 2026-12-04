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

type NewSession = Session & { refreshDigest: string };

const sessionFields = sql`
  id, player_id AS playerId, issued_at AS issuedAt, expires_at AS expiresAt`;

const activeSession = (id: string, now: number) => sql`
  id = ${id} AND issued_at <= ${now} AND expires_at > ${now} AND revoked_at IS NULL`;

@Injectable()
export class SessionsDao {
  constructor(@Inject(Database) private readonly database: Database) {}

  async create(session: NewSession) {
    await this.database.query(
      sql`
        INSERT INTO application_sessions (id, player_id, refresh_digest, issued_at, expires_at)
        VALUES (${session.id}, ${session.playerId}, ${session.refreshDigest}, ${session.issuedAt}, ${session.expiresAt})
      `.compile(queries),
    );
  }

  async createRegistrationGrant(
    digest: string,
    email: string,
    now: number,
    expiresAt: number,
  ) {
    await this.database.batch([
      sql`DELETE FROM application_registration_grants WHERE expires_at <= ${now}`.compile(
        queries,
      ),
      sql`
        INSERT INTO application_registration_grants (digest, email, expires_at)
        VALUES (${digest}, ${email}, ${expiresAt})
      `.compile(queries),
    ]);
  }

  async findRegistrationEmail(digest: string, now: number) {
    const [grant] = await this.database.query(
      sql<{ email: string }>`
        SELECT email FROM application_registration_grants
        WHERE digest = ${digest} AND expires_at > ${now}
      `.compile(queries),
    );
    return grant?.email;
  }

  async completeRegistration(digest: string, session: NewSession) {
    const [[created]] = await this.database.batch([
      sql<{ id: string }>`
        INSERT INTO application_sessions (id, player_id, refresh_digest, issued_at, expires_at)
        SELECT ${session.id}, player.id, ${session.refreshDigest}, ${session.issuedAt}, ${session.expiresAt}
        FROM application_registration_grants AS grant
        JOIN players AS player ON player.email = grant.email
        WHERE grant.digest = ${digest} AND grant.expires_at > ${session.issuedAt}
          AND player.id = ${session.playerId}
        RETURNING id
      `.compile(queries),
      sql`
        DELETE FROM application_registration_grants WHERE digest = ${digest} AND changes() = 1
      `.compile(queries),
    ]);
    return created;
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
