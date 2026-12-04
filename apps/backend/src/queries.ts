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
  avatar_key?: string | null;
}

export interface FriendshipRow {
  first_player_id: string;
  second_player_id: string;
  requester_id: string;
  accepted_at: string | null;
}

export const queries = new Kysely<{
  players: PlayerRow;
  player_friendships: FriendshipRow;
  avatar_cleanup: { object_key: string; eligible_at: string };
}>({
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
  avatarFor: (id: string) =>
    queries.selectFrom("players").select("avatar_key").where("id", "=", id),
  swapAvatar: (id: string, previous: string | null, next: string | null) =>
    queries
      .updateTable("players")
      .set({ avatar_key: next })
      .where("id", "=", id)
      .where("avatar_key", "is", previous)
      .returningAll(),
  queueAvatar: (key: string, eligibleAt: string) =>
    queries
      .insertInto("avatar_cleanup")
      .values({ object_key: key, eligible_at: eligibleAt }),
  removeAvatarFromQueue: (key: string) =>
    queries.deleteFrom("avatar_cleanup").where("object_key", "=", key),
  retiredAvatars: (now: string) =>
    queries
      .selectFrom("avatar_cleanup")
      .select("object_key")
      .where("eligible_at", "<=", now)
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom("players")
              .select("id")
              .whereRef("avatar_key", "=", "object_key"),
          ),
        ),
      )
      .orderBy("eligible_at")
      .limit(8),
  listPlayers: () =>
    queries
      .selectFrom("players")
      .select(["id", "display_name", "avatar_key"])
      .orderBy("display_name")
      .orderBy("id"),
};
