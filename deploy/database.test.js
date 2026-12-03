import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { fetchPrivateSite } from "./private-site.js";

const owner = "owner@example.com";
const access = { access: { getIdentity: async () => ({ email: owner }) } };
const url = "https://ping-pong.example.com/api/db/health";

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

test("the authenticated database endpoint executes a Kysely query against local D1", async (t) => {
  const response = await fetchPrivateSite(
    new Request(url),
    { DB: await openLocalDatabase(t) },
    access,
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
});

test("database health fails closed and reports a missing binding as unavailable", async () => {
  const env = {};
  const anonymous = await fetchPrivateSite(new Request(url), env, {});
  assert.equal(anonymous.status, 403);

  const missing = await fetchPrivateSite(new Request(url), env, access);
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { status: "unavailable" });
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
  await database
    .prepare(
      "UPDATE games SET creator_score = 11, opponent_score = 8, closed_at = ?",
    )
    .bind(time)
    .run();
  assert.equal(
    await database
      .prepare("SELECT opponent_score FROM games")
      .first("opponent_score"),
    8,
  );
});
