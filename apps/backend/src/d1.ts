import type { CompiledQuery } from "kysely";

export async function executeD1<Row>(
  query: CompiledQuery<Row>,
  env = process.env,
  request = fetch,
): Promise<Row[]> {
  const { D1_ACCOUNT_ID, D1_DATABASE_ID, D1_API_TOKEN } = env;
  if (!D1_ACCOUNT_ID || !D1_DATABASE_ID || !D1_API_TOKEN) {
    throw new Error("D1 is not configured");
  }

  const account = encodeURIComponent(D1_ACCOUNT_ID);
  const database = encodeURIComponent(D1_DATABASE_ID);
  const response = await request(
    `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${D1_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sql: query.sql,
        params: query.parameters.map(String),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    },
  );

  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("D1 request failed");
  }

  const body = (await response.json()) as {
    success?: boolean;
    result?: Array<{ success?: boolean; results?: Row[] }>;
  };
  const result = body.result?.[0];
  if (!body.success || !result?.success || !Array.isArray(result.results)) {
    throw new Error("D1 query failed");
  }
  return result.results;
}
