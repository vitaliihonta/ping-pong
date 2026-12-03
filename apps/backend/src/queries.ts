import {
  DummyDriver,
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

export const queries = new Kysely<{ players: PlayerRow }>({
  dialect: {
    createAdapter: () => new SqliteAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (db) => new SqliteIntrospector(db),
    createQueryCompiler: () => new SqliteQueryCompiler(),
  },
});

export const queriesFor = {
  health: () => queries.selectNoFrom((eb) => eb.val(1).as("ready")),
  findPlayer: ({ email }: { email: string }) =>
    queries.selectFrom("players").selectAll().where("email", "=", email),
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
};
