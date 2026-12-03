export const d1Hostname = "ping-pong-db.internal";

function isQuery(input) {
  return (
    typeof input?.sql === "string" &&
    Boolean(input.sql.trim()) &&
    Array.isArray(input.params) &&
    input.params.every(
      (value) =>
        value === null || typeof value === "string" || Number.isFinite(value),
    )
  );
}

export async function fetchD1(request, database) {
  const url = new URL(request.url);
  const batch = url.pathname === "/batch";
  if (
    url.origin !== `http://${d1Hostname}` ||
    (!batch && url.pathname !== "/query")
  ) {
    return new Response(null, { status: 404 });
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }

  const input = await request.json().catch(() => null);
  const queries = batch ? input?.queries : [input];
  if (!Array.isArray(queries) || !queries.length || !queries.every(isQuery)) {
    return Response.json({ error: "Invalid database query" }, { status: 400 });
  }
  if (!database) {
    return Response.json({ error: "Database unavailable" }, { status: 503 });
  }

  try {
    const statements = queries.map(({ sql, params }) =>
      database.prepare(sql).bind(...params),
    );
    if (batch) {
      const results = await database.batch(statements);
      if (results.every((result) => result.success)) {
        return Response.json({
          results: results.map((result) => result.results),
        });
      }
    } else {
      const { success, results } = await statements[0].all();
      if (success) return Response.json({ results });
    }
  } catch {
    // SQL and D1 error details stay inside the persistence boundary.
  }
  return Response.json({ error: "Database query failed" }, { status: 500 });
}
