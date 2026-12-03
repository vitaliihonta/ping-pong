import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPrivateSite } from "./private-site.js";

const owner = "owner@example.com";
const accessFor = (email) => ({
  access: { getIdentity: async () => ({ email }) },
});

test("dashboard, assets, and API deny anonymous and unauthorized requests", async () => {
  for (const path of ["/", "/assets/dashboard.js", "/api/health"]) {
    const request = new Request(`https://ping-pong.example.com${path}`, {
      headers: { "Cf-Access-Jwt-Assertion": "untrusted-header" },
    });
    const env = { ACCESS_EMAIL: owner };

    for (const [bindings, context] of [
      [env, {}],
      [env, accessFor("other@example.com")],
      [env, accessFor(undefined)],
      [{}, accessFor(owner)],
    ]) {
      const response = await fetchPrivateSite(request, bindings, context);
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
    }
  }
});

test("authenticated owner requests reach the private container", async () => {
  const request = new Request("https://ping-pong.example.com/api/health", {
    headers: {
      "Cf-Access-Jwt-Assertion": "assertion",
      Cookie: "CF_Authorization=session",
    },
  });
  const response = await fetchPrivateSite(
    request,
    {
      ACCESS_EMAIL: owner,
      PING_PONG: {
        getByName(name) {
          assert.equal(name, "app");
          return {
            async fetch(forwarded) {
              assert.equal(forwarded.url, request.url);
              assert.equal(
                forwarded.headers.has("Cf-Access-Jwt-Assertion"),
                false,
              );
              assert.equal(forwarded.headers.has("Cookie"), false);
              return Response.json({ status: "ok" });
            },
          };
        },
      },
    },
    accessFor("OWNER@example.com"),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), { status: "ok" });
});
