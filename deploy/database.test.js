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

  await checkMigrationAndOperations(database);
});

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
