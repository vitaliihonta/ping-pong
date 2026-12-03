export const d1Hostname = "ping-pong-db.internal";

export async function fetchD1(request, database) {
  const url = new URL(request.url);
  if (url.origin !== `http://${d1Hostname}` || url.pathname !== "/query") {
    return new Response(null, { status: 404 });
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }

  const input = await request.json().catch(() => null);
  if (
    typeof input?.sql !== "string" ||
    !input.sql.trim() ||
    !Array.isArray(input.params) ||
    !input.params.every(
      (value) =>
        value === null || typeof value === "string" || Number.isFinite(value),
    )
  ) {
    return Response.json({ error: "Invalid database query" }, { status: 400 });
  }
  if (!database) {
    return Response.json({ error: "Database unavailable" }, { status: 503 });
  }

  try {
    const { success, results } = await database
      .prepare(input.sql)
      .bind(...input.params)
      .all();
    if (success) return Response.json({ results });
  } catch {
    // SQL and D1 error details stay inside the persistence boundary.
  }
  return Response.json({ error: "Database query failed" }, { status: 500 });
}
