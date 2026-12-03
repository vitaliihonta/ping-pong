import { Kysely, PostgresDialect, sql } from "kysely";
import { Pool } from "pg";

const db = new Kysely<Record<string, never>>({
  dialect: new PostgresDialect({
    pool: new Pool({
      connectionString:
        process.env.DATABASE_URL ??
        "postgres://ping_pong:ping_pong@127.0.0.1:5433/ping_pong",
      connectionTimeoutMillis: 5000,
    }),
  }),
});

try {
  await sql`select 1`.execute(db);
  console.log("PostgreSQL connection OK");
} finally {
  await db.destroy();
}
