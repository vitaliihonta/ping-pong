import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPrivateSite } from "./private-site.js";

test("browser API writes require a matching origin and native bearer writes can omit it", async () => {
  const origin = "https://ping-pong.example.com";
  for (const [headers, expected] of [
    [{ Cookie: "__Host-ping-pong-access=session", Origin: origin }, 200],
    [{ Cookie: "__Host-ping-pong-access=session" }, 403],
    [
      {
        Cookie: "__Host-ping-pong-access=session",
        Origin: "https://other.example.com",
      },
      403,
    ],
    [{ Authorization: "Bearer app-token" }, 200],
  ]) {
    const response = await fetchPrivateSite(
      new Request(`${origin}/api/players`, { method: "POST", headers }),
      { PING_PONG: { getByName: () => ({ fetch: () => Response.json({}) }) } },
      {},
    );
    assert.equal(response.status, expected);
    if (expected === 403)
      assert.equal((await response.json()).code, "ORIGIN_MISMATCH");
  }
});

test("live subscriptions check app sessions and competition scope before creating a stream", async () => {
  const host = "https://ping-pong.example.com";
  const competitionId = "634a0ccc-eb77-46f6-b114-aa6399d18611";
  const target = `${host}/api/competitions/${competitionId}/events`;
  const relayRequests = [];
  let subscribed = 0;
  let containerStatus = 403;
  let authorizedUntil = Math.floor(Date.now() / 1000) + 60;
  const env = {
    PING_PONG: {
      getByName: () => ({
        fetch(forwarded) {
          assert.equal(forwarded.url, target.slice(0, -"/events".length));
          assert.equal(
            forwarded.headers.has("X-Ping-Pong-Verified-Email"),
            false,
          );
          assert.equal(
            forwarded.headers.get("X-Ping-Pong-Require-App-Session"),
            "1",
          );
          return Response.json(
            {},
            {
              status: containerStatus,
              headers: {
                "X-Ping-Pong-Authorized-Until": String(authorizedUntil),
              },
            },
          );
        },
      }),
    },
    COMPETITION_EVENTS: {
      getByName(id) {
        assert.equal(id, competitionId);
        return {
          fetch(request) {
            assert.equal(new URL(request).pathname, "/subscribe");
            relayRequests.push(new URL(request));
            subscribed++;
            return new Response("event: ready\ndata: {}\n\n", {
              headers: { "Content-Type": "text/event-stream" },
            });
          },
        };
      },
    },
  };
  assert.equal(
    (await fetchPrivateSite(new Request(target), env, {})).status,
    403,
  );
  const connect = (headers = {}, options = {}) =>
    fetchPrivateSite(new Request(target, { headers, ...options }), env, {});
  assert.equal((await connect()).status, 403);
  containerStatus = 404;
  assert.equal((await connect()).status, 404);
  assert.equal(subscribed, 0);
  containerStatus = 200;
  assert.equal(
    (await connect({ Origin: "https://unrelated.example" })).status,
    403,
  );
  assert.equal((await connect({ "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await connect({}, { method: "POST" })).status, 405);
  const stream = await connect({ Authorization: "Bearer app-token" });
  assert.equal(stream.status, 200);
  assert.equal(
    stream.headers.get("Cache-Control"),
    "private, no-store, no-transform",
  );
  assert.match(await stream.text(), /event: ready/);
  const browser = await connect({
    Cookie: "__Host-ping-pong-access=session",
    "Sec-Fetch-Site": "same-origin",
  });
  assert.equal(browser.status, 200);
  await browser.body.cancel();
  assert.equal(
    relayRequests.at(-1).searchParams.get("expires"),
    String(authorizedUntil),
  );
  authorizedUntil -= 120;
  assert.equal(
    (await connect({ Authorization: "Bearer app-token" })).status,
    403,
  );
  assert.equal(subscribed, 2);
});

test("only successful private mutation responses can publish revisions", async (t) => {
  t.mock.method(console, "warn", () => {});
  const id = "634a0ccc-eb77-46f6-b114-aa6399d18611";
  const header = "X-Ping-Pong-Competition-Revision";
  const idHeader = "X-Ping-Pong-Competition-Id";
  let metadata = "3";
  let status = 200;
  let scope;
  const published = [];
  const background = [];
  const env = {
    PING_PONG: {
      getByName: () => ({
        fetch(request) {
          assert.equal(request.headers.has(header), false);
          assert.equal(request.headers.has(idHeader), false);
          return Response.json(
            { saved: true },
            {
              status,
              headers: metadata ? { [header]: metadata, [idHeader]: id } : {},
            },
          );
        },
      }),
    },
    COMPETITION_EVENTS: {
      getByName(id) {
        scope = id;
        return {
          publish(revision) {
            published.push(revision);
            throw new Error("Relay unavailable");
          },
        };
      },
    },
  };
  const ctx = {
    waitUntil: (task) => background.push(task),
  };
  const send = (path = `/api/competitions/${id}/end`, method = "POST") =>
    fetchPrivateSite(
      new Request(`https://ping-pong.example.com${path}`, {
        method,
        headers: { [header]: "999", [idHeader]: "untrusted" },
      }),
      env,
      ctx,
    );
  const success = await send();
  assert.equal(success.status, 200);
  assert.equal(success.headers.has(header), false);
  assert.equal(success.headers.has(idHeader), false);
  assert.deepEqual(await success.json(), { saved: true });
  await Promise.all(background);
  assert.equal(scope, id);
  status = 409;
  assert.equal((await send()).status, 409);
  status = 200;
  await send(undefined, "GET");
  await send("/api/players");
  metadata = null;
  await send();
  metadata = "9999999999999999999999";
  await send();
  await Promise.all(background);
  assert.deepEqual(published, [3]);
  metadata = "4";
  await send(`/api/competitions/${id}/end/`);
  await Promise.all(background);
  assert.deepEqual(published, [3, 4]);
});
