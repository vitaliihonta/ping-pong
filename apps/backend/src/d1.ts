import type { CompiledQuery } from "kysely";

const queryEndpoint = "http://ping-pong-db.internal/query";

export async function executeD1<Row>(
  query: CompiledQuery<Row>,
  request = fetch,
): Promise<Row[]> {
  const response = await request(queryEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql: query.sql, params: query.parameters }),
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("D1 request failed");
  }

  const body = (await response.json()) as { results?: Row[] };
  if (!Array.isArray(body.results)) {
    throw new Error("D1 query failed");
  }
  return body.results;
}
