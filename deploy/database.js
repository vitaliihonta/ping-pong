import {
  DummyDriver,
  Kysely,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from "kysely";

// Kysely compiles SQLite queries. The Worker executes them through its D1 binding.
const queries = new Kysely({
  dialect: {
    createAdapter: () => new SqliteAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (db) => new SqliteIntrospector(db),
    createQueryCompiler: () => new SqliteQueryCompiler(),
  },
});

const readinessQuery = queries
  .selectNoFrom((eb) => eb.val(1).as("ready"))
  .compile();

export async function databaseHealth(request, database) {
  if (request.method !== "GET") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405, headers: { Allow: "GET" } },
    );
  }

  try {
    const ready = await database
      ?.prepare(readinessQuery.sql)
      .bind(...readinessQuery.parameters)
      .first("ready");
    if (ready === 1) {
      return Response.json({ status: "ok" });
    }
  } catch {
    // The health response must not expose database errors or configuration.
  }

  return Response.json({ status: "unavailable" }, { status: 503 });
}
