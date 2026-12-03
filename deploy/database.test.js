import assert from "node:assert/strict";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { fetchPrivateSite } from "./private-site.js";

const owner = "owner@example.com";
const access = { access: { getIdentity: async () => ({ email: owner }) } };
const url = "https://ping-pong.example.com/api/db/health";

test("the owner-only database endpoint executes a Kysely query against local D1", async (t) => {
  const local = new Miniflare({
    workers: [
      {
        config: {
          name: "ping-pong-test",
          compatibilityDate: "2026-12-03",
          manifest: {
            mainModule: "test.mjs",
            modules: {
              "test.mjs": { type: "esm", contents: "export default {};" },
            },
          },
          env: { DB: { type: "d1", id: "ping-pong-integration-test" } },
          exports: {},
        },
      },
    ],
  });
  t.after(() => local.dispose());

  const response = await fetchPrivateSite(
    new Request(url),
    { ACCESS_EMAIL: owner, DB: await local.getD1Database("DB") },
    access,
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});

test("database health fails closed and reports a missing binding as unavailable", async () => {
  const env = { ACCESS_EMAIL: owner };
  const anonymous = await fetchPrivateSite(new Request(url), env, {});
  assert.equal(anonymous.status, 403);

  const missing = await fetchPrivateSite(new Request(url), env, access);
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { status: "unavailable" });
});
