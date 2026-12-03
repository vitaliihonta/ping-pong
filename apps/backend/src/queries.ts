import {
  DummyDriver,
  type Generated,
  Kysely,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from "kysely";

interface PlayerRow {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
}

interface GameRow {
  id: string;
  creator_player_id: string;
  opponent_player_id: string;
  started_at: string;
  closed_at: Generated<string | null>;
  creator_score: Generated<number | null>;
  opponent_score: Generated<number | null>;
}

export const queries = new Kysely<{ players: PlayerRow; games: GameRow }>({
  dialect: {
    createAdapter: () => new SqliteAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (db) => new SqliteIntrospector(db),
    createQueryCompiler: () => new SqliteQueryCompiler(),
  },
});

const gameView = () =>
  queries
    .selectFrom("games")
    .innerJoin("players as creator", "creator.id", "games.creator_player_id")
    .innerJoin("players as opponent", "opponent.id", "games.opponent_player_id")
    .selectAll("games")
    .select([
      "creator.display_name as creator_display_name",
      "opponent.display_name as opponent_display_name",
    ]);

export const queriesFor = {
  health: () => queries.selectNoFrom((eb) => eb.val(1).as("ready")),
  findPlayer: ({ email }: { email: string }) =>
    queries.selectFrom("players").selectAll().where("email", "=", email),
  findPlayerById: ({ id }: { id: string }) =>
    queries.selectFrom("players").select("id").where("id", "=", id),
  registerPlayer: ({
    id,
    email,
    displayName,
    createdAt,
  }: {
    id: string;
    email: string;
    displayName: string;
    createdAt: string;
  }) =>
    queries
      .insertInto("players")
      .values({ id, email, display_name: displayName, created_at: createdAt })
      .onConflict((conflict) => conflict.column("email").doNothing())
      .returningAll(),
  listPlayers: () =>
    queries
      .selectFrom("players")
      .select(["id", "display_name"])
      .orderBy("display_name")
      .orderBy("id"),
  createGame: ({
    id,
    creatorId,
    opponentId,
    startedAt,
  }: {
    id: string;
    creatorId: string;
    opponentId: string;
    startedAt: string;
  }) =>
    queries
      .insertInto("games")
      .values({
        id,
        creator_player_id: creatorId,
        opponent_player_id: opponentId,
        started_at: startedAt,
      })
      .returningAll(),
  findGame: ({ id }: { id: string }) => gameView().where("games.id", "=", id),
  listGames: () =>
    gameView().orderBy("games.started_at", "desc").orderBy("games.id"),
  closeGame: ({
    id,
    creatorId,
    creatorScore,
    opponentScore,
    closedAt,
  }: {
    id: string;
    creatorId: string;
    creatorScore: number;
    opponentScore: number;
    closedAt: string;
  }) =>
    queries
      .updateTable("games")
      .set({
        creator_score: creatorScore,
        opponent_score: opponentScore,
        closed_at: closedAt,
      })
      .where("id", "=", id)
      .where("creator_player_id", "=", creatorId)
      .where("closed_at", "is", null)
      .returningAll(),
};
