import type { CompiledQuery } from "kysely";

const endpoint = "http://ping-pong-db.internal";

type BatchRows<Queries extends readonly CompiledQuery[]> = {
  [Index in keyof Queries]: Queries[Index] extends CompiledQuery<infer Row>
    ? Row[]
    : never;
};

function queryPayload(query: CompiledQuery) {
  return { sql: query.sql, params: query.parameters };
}

async function requestD1(path: string, payload: object, request: typeof fetch) {
  const response = await request(`${endpoint}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("D1 request failed");
  }

  const body = (await response.json()) as { results?: unknown };
  if (!Array.isArray(body.results)) {
    throw new Error("D1 query failed");
  }
  return body.results;
}

export async function executeD1<Row>(
  query: CompiledQuery<Row>,
  request = fetch,
): Promise<Row[]> {
  return requestD1("query", queryPayload(query), request);
}

export async function executeD1Batch<
  const Queries extends readonly CompiledQuery[],
>(queries: Queries, request = fetch): Promise<BatchRows<Queries>> {
  const results = await requestD1(
    "batch",
    { queries: queries.map(queryPayload) },
    request,
  );
  if (results.length !== queries.length || !results.every(Array.isArray)) {
    throw new Error("D1 batch failed");
  }
  return results as BatchRows<Queries>;
}
