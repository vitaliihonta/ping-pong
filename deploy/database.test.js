import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { executeD1 } from "../apps/backend/src/d1.ts";
import { queriesFor } from "../apps/backend/src/queries.ts";

import { d1Hostname, fetchD1 } from "./d1-gateway.js";

function executeLocally(database, query) {
  return executeD1(query, async (url, options) => {
    assert.equal(url, `http://${d1Hostname}/query`);
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.Authorization, undefined);
    return fetchD1(new Request(url, options), database);
  });
}

async function openLocalDatabase(t) {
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
  return local.getD1Database("DB");
}

test("backend sends compiled SQL to the private D1 query endpoint", async (t) => {
  const rows = await executeLocally(
    await openLocalDatabase(t),
    queriesFor.health().compile(),
  );
  assert.equal(rows[0].ready, 1);
});

test("D1 transport rejects wrong hosts, routes, methods, and payloads", async () => {
  const url = `http://${d1Hostname}/query`;
  assert.equal(
    (await fetchD1(new Request("https://ping-pong.example.com/query"))).status,
    404,
  );
  assert.equal(
    (await fetchD1(new Request(`http://${d1Hostname}/health`))).status,
    404,
  );
  assert.equal((await fetchD1(new Request(url))).status, 405);
  const post = (body) =>
    new Request(url, { method: "POST", body: JSON.stringify(body) });
  assert.equal(
    (await fetchD1(post({ sql: "select ?", params: [{}] }))).status,
    400,
  );
  assert.equal(
    (await fetchD1(post({ sql: "select ?", params: [1] }))).status,
    503,
  );
  await assert.rejects(
    executeLocally(undefined, queriesFor.health().compile()),
    /request failed/,
  );
});

test("the migration enforces player identity and valid games", async (t) => {
  const database = await openLocalDatabase(t);
  await migrate(database);
  await checkMigrationAndOperations(database);
});

async function migrate(database) {
  const migration = await readFile(
    new URL("./migrations/0001_players_and_games.sql", import.meta.url),
    "utf8",
  );
  for (const statement of migration
    .split(";")
    .map((sql) => sql.trim())
    .filter(Boolean)) {
    await database.prepare(statement).run();
  }
}

async function checkMigrationAndOperations(database) {
  const creator = "3d13eb5e-2d38-4e51-86cd-47d1e4777a13";
  const opponent = "b685eafd-4fc7-445a-9231-eb70581f695d";
  const time = "2026-12-03T17:00:00Z";
  const addPlayer = (id, email) =>
    database
      .prepare("INSERT INTO players VALUES (?, ?, ?, ?)")
      .bind(id, email, "Player", time)
      .run();

  await addPlayer(creator, "creator@example.com");
  await assert.rejects(addPlayer(opponent, "creator@example.com"), /UNIQUE/);
  await assert.rejects(addPlayer("invalid", "opponent@example.com"), /CHECK/);

  const startGame = (opponentId) =>
    database
      .prepare(
        "INSERT INTO games (id, creator_player_id, opponent_player_id, started_at) VALUES (?, ?, ?, ?)",
      )
      .bind("game-1", creator, opponentId, time)
      .run();

  await assert.rejects(startGame(opponent), /FOREIGN KEY/);
  await assert.rejects(startGame(creator), /CHECK/);
  await addPlayer(opponent, "opponent@example.com");
  await startGame(opponent);
  await assert.rejects(
    database.prepare("UPDATE games SET creator_score = 11").run(),
    /CHECK/,
  );
  const query = (statement) => executeLocally(database, statement.compile());
  const close = (creatorId, opponentScore) =>
    query(
      queriesFor.closeGame({
        id: "game-1",
        creatorId,
        creatorScore: 11,
        opponentScore,
        closedAt: time,
      }),
    );

  assert.deepEqual(await close(opponent, 8), []);
  const rows = (
    await Promise.all([close(creator, 8), close(creator, 9)])
  ).flat();
  assert.equal(rows.length, 1);
  const stored = await query(queriesFor.findGame({ id: "game-1" }));
  assert.deepEqual(
    stored.map((row) => row.opponent_score),
    [rows[0].opponent_score],
  );

  const players = await query(queriesFor.listPlayers());
  assert.deepEqual(players.map(Object.keys), [
    ["id", "display_name"],
    ["id", "display_name"],
  ]);
}

test("NestJS player and game API persists and authorizes requests through D1", async (t) => {
  const database = await openLocalDatabase(t);
  await migrate(database);

  const { NestFactory } = await import("@nestjs/core");
  const { AppModule } = await import("../apps/backend/dist/app.module.js");
  const { apiValidation } = await import("../apps/backend/dist/api-errors.js");
  const app = await NestFactory.create(AppModule, {
    logger: false,
    abortOnError: false,
  });
  t.after(() => app.close());
  app.setGlobalPrefix("api");
  app.useGlobalPipes(apiValidation);
  await app.listen(0, "127.0.0.1");

  const fetchHttp = fetch;
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(url, `http://${d1Hostname}/query`);
    return fetchD1(new Request(url, options), database);
  });

  async function request(path, { email, data, status, code } = {}) {
    const headers = {};
    if (email) headers["X-Ping-Pong-Verified-Email"] = email;
    if (data !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetchHttp(`${await app.getUrl()}/api/${path}`, {
      headers,
      ...(data === undefined
        ? {}
        : { method: "POST", body: JSON.stringify(data) }),
    });
    const body = await response.json();
    assert.equal(response.status, status ?? 200, JSON.stringify(body));
    if (code) {
      assert.equal(body.code, code);
      assert.equal(typeof body.message, "string");
    }
    return body;
  }

  const malformed = await fetchHttp(`${await app.getUrl()}/api/players`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Ping-Pong-Verified-Email": "alex@example.com",
    },
    body: "{",
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).code, "INVALID_INPUT");

  const alex = "alex@example.com";
  const sam = "sam@example.com";
  const pat = "pat@example.com";
  const registration = (email, displayName, status = 201, identity = email) =>
    request("players", {
      email: identity,
      data: { email, displayName },
      status,
    });

  await request("me", { status: 401, code: "AUTHENTICATION_REQUIRED" });
  assert.deepEqual(await request("me", { email: " ALEX@EXAMPLE.COM " }), {
    player: null,
    email: alex,
  });
  for (const path of ["players", "games", "games/missing"]) {
    await request(path, {
      email: alex,
      status: 403,
      code: "REGISTRATION_REQUIRED",
    });
  }
  await request("players", {
    email: alex,
    data: { displayName: "Alex" },
    status: 400,
    code: "INVALID_INPUT",
  });
  await request("players", {
    email: alex,
    data: { displayName: "   ", email: alex },
    status: 400,
    code: "INVALID_INPUT",
  });
  await request("players", {
    email: alex,
    data: { displayName: "Alex", email: sam },
    status: 403,
    code: "EMAIL_MISMATCH",
  });
  assert.deepEqual(await request("me", { email: alex }), {
    player: null,
    email: alex,
  });

  const profile = await registration(" ALEX@EXAMPLE.COM ", " Alex ", 201, alex);
  const alexId = profile.player.id;
  assert.match(
    alexId,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.deepEqual(profile, {
    player: { id: alexId, displayName: "Alex", email: alex },
  });
  assert.deepEqual(await registration(alex, "Changed", 200), profile);
  assert.deepEqual(await request("me", { email: alex }), profile);
  const {
    player: { id: samId },
  } = await registration(sam, "Sam");
  const {
    player: { id: patId },
  } = await registration(pat, "Pat");
  const creator = { id: alexId, displayName: "Alex" };
  const opponent = { id: samId, displayName: "Sam" };
  assert.deepEqual(await request("players", { email: sam }), {
    players: [creator, { id: patId, displayName: "Pat" }, opponent],
  });

  const create = (data, status, code) =>
    request("games", { email: alex, data, status, code });
  await create({}, 400, "INVALID_INPUT");
  await create({ opponentPlayerId: "invalid" }, 400, "INVALID_INPUT");
  await create(
    { opponentPlayerId: alexId.toUpperCase() },
    400,
    "INVALID_OPPONENT",
  );
  await create(
    { opponentPlayerId: "00000000-0000-4000-8000-000000000000" },
    404,
    "OPPONENT_NOT_FOUND",
  );
  assert.deepEqual(await request("games", { email: pat }), { games: [] });

  const game = await create(
    { opponentPlayerId: samId, creatorPlayerId: patId },
    201,
  );
  const path = `games/${game.id}`;
  assert.deepEqual(game, {
    id: game.id,
    status: "open",
    creator,
    opponent,
    startedAt: game.startedAt,
    closedAt: null,
    finalScore: null,
  });
  assert.ok(Number.isFinite(Date.parse(game.startedAt)));
  assert.deepEqual(await request("games", { email: pat }), { games: [game] });
  assert.deepEqual(await request(path, { email: pat }), game);
  await request("games/missing", {
    email: pat,
    status: 404,
    code: "GAME_NOT_FOUND",
  });

  const scores = { creatorScore: 11, opponentScore: 0 };
  const close = (email, data, status, code) =>
    request(`${path}/close`, { email, data, status, code });
  await close(sam, scores, 403, "NOT_GAME_CREATOR");
  for (const invalid of [
    {},
    { creatorScore: 11 },
    ...[-1, 1.5, "8", null, Number.MAX_SAFE_INTEGER + 1].map(
      (opponentScore) => ({ creatorScore: 11, opponentScore }),
    ),
  ]) {
    await close(alex, invalid, 400, "INVALID_INPUT");
  }
  assert.deepEqual(await request(path, { email: pat }), game);

  const closed = await close(alex, scores);
  assert.deepEqual(closed, {
    ...game,
    status: "closed",
    closedAt: closed.closedAt,
    finalScore: { creator: 11, opponent: 0 },
  });
  assert.ok(Date.parse(closed.closedAt) >= Date.parse(game.startedAt));
  assert.deepEqual(await close(alex, scores), closed);
  await close(alex, { ...scores, opponentScore: 8 }, 409, "SCORE_CONFLICT");
  await close(pat, scores, 403, "NOT_GAME_CREATOR");
  assert.deepEqual(await request(path, { email: pat }), closed);
  const laterGame = await create({ opponentPlayerId: patId }, 201);
  assert.deepEqual(await request("games", { email: sam }), {
    games: [laterGame, closed],
  });
});
