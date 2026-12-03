import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPrivateSite } from "./private-site.js";

const owner = "owner@example.com";
const tester = "tester@example.com";
const forgedIdentity = { "X-Ping-Pong-Verified-Email": owner };
const accessFor = (email) => ({
  access: { getIdentity: async () => ({ email }) },
});

test("dashboard, assets, and API require a Cloudflare Access email identity", async () => {
  for (const path of ["/", "/assets/dashboard.js", "/api/health"]) {
    const request = new Request(`https://ping-pong.example.com${path}`, {
      headers: {
        "Cf-Access-Jwt-Assertion": "untrusted-header",
        ...forgedIdentity,
      },
    });
    for (const context of [{}, accessFor(undefined), accessFor("  ")]) {
      const response = await fetchPrivateSite(request, {}, context);
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
    }
  }
});

for (const email of [owner, tester]) {
  test(`requests from ${email} reach the container with verified identity`, async () => {
    const request = new Request("https://ping-pong.example.com/api/health", {
      headers: {
        "Cf-Access-Jwt-Assertion": "assertion",
        Cookie: "CF_Authorization=session",
        Authorization: "Bearer cloudflare-token",
        "X-Ping-Pong-Verified-Email": "forged@example.com",
      },
    });
    const response = await fetchPrivateSite(
      request,
      {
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
                assert.equal(forwarded.headers.has("Authorization"), false);
                assert.equal(
                  forwarded.headers.get("X-Ping-Pong-Verified-Email"),
                  email,
                );
                return Response.json({ status: "ok" });
              },
            };
          },
        },
      },
      accessFor(email.toUpperCase()),
    );

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(await response.json(), { status: "ok" });
  });
}

test("browser API writes require a matching origin and native bearer writes can omit it", async () => {
  const origin = "https://ping-pong.example.com";
  for (const [headers, expected] of [
    [{ Cookie: "CF_Authorization=session", Origin: origin }, 200],
    [{ Cookie: "CF_Authorization=session" }, 403],
    [
      {
        Cookie: "CF_Authorization=session",
        Origin: "https://other.example.com",
      },
      403,
    ],
    [{ Authorization: "Bearer cloudflare-token" }, 200],
  ]) {
    const response = await fetchPrivateSite(
      new Request(`${origin}/api/players`, { method: "POST", headers }),
      { PING_PONG: { getByName: () => ({ fetch: () => Response.json({}) }) } },
      accessFor(owner),
    );
    assert.equal(response.status, expected);
    if (expected === 403)
      assert.equal((await response.json()).code, "ORIGIN_MISMATCH");
  }
});
