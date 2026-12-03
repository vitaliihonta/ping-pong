import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { executeD1 } from "../apps/backend/src/d1.ts";
import { queriesFor } from "../apps/backend/src/queries.ts";

const env = {
  D1_ACCOUNT_ID: "test-account",
  D1_DATABASE_ID: "test-database",
  D1_API_TOKEN: "test-token",
};

function executeLocally(database, query) {
  return executeD1(query, env, async (url, options) => {
    assert.equal(
      url,
      "https://api.cloudflare.com/client/v4/accounts/test-account/d1/database/test-database/query",
    );
    assert.equal(options.headers.Authorization, "Bearer test-token");
    assert.equal(options.redirect, "error");
    const { sql, params } = JSON.parse(options.body);
    assert.ok(params.every((param) => typeof param === "string"));
    const { results } = await database
      .prepare(sql)
      .bind(...params)
      .all();
    return Response.json({
      success: true,
      result: [{ success: true, results }],
    });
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

test("backend sends compiled SQL to the D1 query API", async (t) => {
  const rows = await executeLocally(
    await openLocalDatabase(t),
    queriesFor.health().compile(),
  );
  assert.equal(Number(rows[0].ready), 1);
});

test("backend rejects missing configuration and unsuccessful D1 queries", async () => {
  const query = queriesFor.health().compile();
  const unavailable = () =>
    Promise.resolve(new Response(null, { status: 403 }));
  await assert.rejects(executeD1(query, {}, unavailable), /not configured/);
  await assert.rejects(executeD1(query, env, unavailable), /request failed/);
  await assert.rejects(
    executeD1(query, env, async () =>
      Response.json({
        success: true,
        result: [{ success: false }],
      }),
    ),
    /query failed/,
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
