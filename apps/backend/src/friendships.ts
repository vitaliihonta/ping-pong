import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { apiError } from "./api-errors.ts";
import { Database } from "./infrastructure/database/database.ts";
import { identityHeader, Players } from "./players.ts";
import { type FriendshipRow, queries } from "./queries.ts";

const playerUuid = new ParseUUIDPipe({ version: "4" });

function pairFor(callerId: string, otherId: string) {
  if (callerId === otherId) {
    throw apiError(400, "INVALID_FRIEND_TARGET", "Choose another player.");
  }
  const [first, second] =
    callerId < otherId ? [callerId, otherId] : [otherId, callerId];
  return {
    first_player_id: first,
    second_player_id: second,
  };
}

function findRelationship(pair: ReturnType<typeof pairFor>) {
  return queries
    .selectFrom("player_friendships")
    .selectAll()
    .where("first_player_id", "=", pair.first_player_id)
    .where("second_player_id", "=", pair.second_player_id)
    .compile();
}

function relationshipView(row: FriendshipRow, callerId: string) {
  const playerId =
    row.first_player_id === callerId
      ? row.second_player_id
      : row.first_player_id;
  const status =
    row.accepted_at !== null
      ? "friends"
      : row.requester_id === callerId
        ? "outgoing"
        : "incoming";
  return { playerId, status };
}

@Controller("me/friendships")
export class FriendshipsController {
  constructor(
    @Inject(Players) private readonly players: Players,
    @Inject(Database) private readonly database: Database,
  ) {}

  @Get()
  async list(@Headers(identityHeader) identity: string | undefined) {
    const caller = await this.players.require(identity);
    const relationships = await this.database.query(
      queries
        .selectFrom("player_friendships")
        .selectAll()
        .where(({ eb, or }) =>
          or([
            eb("first_player_id", "=", caller.id),
            eb("second_player_id", "=", caller.id),
          ]),
        )
        .orderBy("first_player_id")
        .orderBy("second_player_id")
        .compile(),
    );
    return {
      relationships: relationships.map((row) =>
        relationshipView(row, caller.id),
      ),
    };
  }

  @Post(":playerId/request")
  @HttpCode(200)
  async send(
    @Headers(identityHeader) identity: string | undefined,
    @Param("playerId", playerUuid) playerId: string,
  ) {
    const caller = await this.players.require(identity);
    const otherId = playerId.toLowerCase();
    const pair = pairFor(caller.id, otherId);
    const [target] = await this.database.query(
      queries
        .selectFrom("players")
        .select("id")
        .where("id", "=", otherId)
        .compile(),
    );
    if (!target) {
      throw apiError(
        404,
        "PLAYER_NOT_FOUND",
        "That player could not be found.",
      );
    }

    const [, [saved]] = await this.database.batch([
      queries
        .insertInto("player_friendships")
        .values({ ...pair, requester_id: caller.id, accepted_at: null })
        .onConflict((conflict) =>
          conflict.columns(["first_player_id", "second_player_id"]).doNothing(),
        )
        .compile(),
      findRelationship(pair),
    ]);
    if (!saved) {
      throw apiError(
        503,
        "DATABASE_UNAVAILABLE",
        "Unable to load the friend request.",
      );
    }
    return relationshipView(saved, caller.id);
  }

  @Post(":playerId/accept")
  @HttpCode(200)
  async accept(
    @Headers(identityHeader) identity: string | undefined,
    @Param("playerId", playerUuid) playerId: string,
  ) {
    const caller = await this.players.require(identity);
    const otherId = playerId.toLowerCase();
    const pair = pairFor(caller.id, otherId);
    const [, [saved]] = await this.database.batch([
      queries
        .updateTable("player_friendships")
        .set({ accepted_at: new Date().toISOString() })
        .where("first_player_id", "=", pair.first_player_id)
        .where("second_player_id", "=", pair.second_player_id)
        .where("requester_id", "=", otherId)
        .where("accepted_at", "is", null)
        .compile(),
      findRelationship(pair),
    ]);
    if (!saved) {
      throw apiError(
        404,
        "FRIEND_REQUEST_NOT_FOUND",
        "There is no friend request from this player.",
      );
    }
    if (saved.requester_id !== otherId) {
      throw apiError(
        403,
        "NOT_FRIEND_REQUEST_RECIPIENT",
        "Only the recipient can accept this request.",
      );
    }
    return relationshipView(saved, caller.id);
  }
}
