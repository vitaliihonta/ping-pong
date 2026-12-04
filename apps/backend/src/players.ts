import { randomUUID } from "node:crypto";
import type { ServerResponse } from "node:http";
import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Injectable,
  Param,
  Post,
  Res,
  StreamableFile,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";

import { apiError } from "./api-errors.ts";
import { normalizeAvatar } from "./avatars.ts";
import { avatarStorage } from "./infrastructure/avatars/avatar-storage.client.ts";
import { Database } from "./infrastructure/database/database.ts";
import { queriesFor } from "./queries.ts";

export const identityHeader = "x-ping-pong-verified-email";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

class Registration {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? normalizeEmail(value) : value,
  )
  @IsEmail()
  email!: string;
}

export function publicPlayer(row: {
  id: string;
  display_name: string;
  avatar_key?: string | null | undefined;
}) {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_key
      ? `/api/players/${row.id}/avatar/${row.avatar_key.split("/").at(-1)}`
      : null,
  };
}

function privatePlayer(
  row: Parameters<typeof publicPlayer>[0] & { email: string },
) {
  return { ...publicPlayer(row), email: row.email };
}

function verifiedEmail(value: string | undefined) {
  const email = value && normalizeEmail(value);
  if (!email) {
    throw apiError(401, "AUTHENTICATION_REQUIRED", "Sign in to continue.");
  }
  return email;
}

@Injectable()
export class Players {
  constructor(@Inject(Database) private readonly database: Database) {}

  async find(email: string) {
    const [player] = await this.database.query(
      queriesFor.findPlayer({ email }).compile(),
    );
    return player;
  }

  async require(identity: string | undefined) {
    const player = await this.find(verifiedEmail(identity));
    if (!player) {
      throw apiError(
        403,
        "REGISTRATION_REQUIRED",
        "Register a player profile to continue.",
      );
    }
    return player;
  }

  async register(identity: string | undefined, registration: Registration) {
    const email = verifiedEmail(identity);
    if (registration.email !== email) {
      throw apiError(
        403,
        "EMAIL_MISMATCH",
        "Use the email address you signed in with.",
      );
    }

    const [created] = await this.database.query(
      queriesFor
        .registerPlayer({
          id: randomUUID(),
          email,
          displayName: registration.displayName,
          createdAt: new Date().toISOString(),
        })
        .compile(),
    );
    const player = created ?? (await this.find(email));
    if (!player) {
      throw apiError(
        503,
        "DATABASE_UNAVAILABLE",
        "Unable to load the player profile.",
      );
    }
    return { player: privatePlayer(player), created: Boolean(created) };
  }
}

@Controller()
export class PlayersController {
  constructor(
    @Inject(Players) private readonly players: Players,
    @Inject(Database) private readonly database: Database,
  ) {}

  @Get("me")
  async me(@Headers(identityHeader) identity: string | undefined) {
    const email = verifiedEmail(identity);
    const player = await this.players.find(email);
    return player ? { player: privatePlayer(player) } : { player: null, email };
  }

  @Post("me/avatar")
  async uploadAvatar(
    @Headers(identityHeader) identity: string | undefined,
    @Body() body: unknown,
  ) {
    const player = await this.players.require(identity);
    const bytes = await normalizeAvatar(body);
    const key = `${player.id}/${randomUUID()}.webp`;
    await this.database.query(
      queriesFor
        .queueAvatar(key, new Date(Date.now() + 60 * 60 * 1000).toISOString())
        .compile(),
    );
    await avatarStorage(key, "PUT", bytes);
    return this.updateAvatar(player, key);
  }

  @Post("me/avatar/remove")
  async removeAvatar(@Headers(identityHeader) identity: string | undefined) {
    return this.updateAvatar(await this.players.require(identity), null);
  }

  private async updateAvatar(
    player: Awaited<ReturnType<Players["require"]>>,
    key: string | null,
  ) {
    const previous = player.avatar_key ?? null;
    const [saved] = await this.database.query(
      queriesFor.swapAvatar(player.id, previous, key).compile(),
    );
    if (!saved) {
      if (key) await this.discardAvatar(key);
      throw apiError(
        409,
        "AVATAR_CHANGED",
        "Your photo changed. Refresh and try again.",
      );
    }
    if (key)
      await this.database
        .query(queriesFor.removeAvatarFromQueue(key).compile())
        .catch(() => {
          console.error(
            "Could not clear published photo from cleanup queue",
            key,
          );
        });
    await this.cleanRetiredAvatars();
    return { player: privatePlayer(saved) };
  }

  private async discardAvatar(key: string) {
    await avatarStorage(key, "DELETE")
      .then(() =>
        this.database.query(queriesFor.removeAvatarFromQueue(key).compile()),
      )
      .catch(() => {
        console.error("Could not remove retired avatar", key);
      });
  }

  private async cleanRetiredAvatars() {
    try {
      const queued = await this.database.query(
        queriesFor.retiredAvatars(new Date().toISOString()).compile(),
      );
      await Promise.all(
        queued.map(({ object_key }) => this.discardAvatar(object_key)),
      );
    } catch (error) {
      console.error("Could not reconcile retired photos", error);
    }
  }

  @Get("players/:id/avatar/:version")
  async readAvatar(
    @Headers(identityHeader) identity: string | undefined,
    @Param("id") id: string,
    @Param("version") version: string,
  ) {
    await this.players.require(identity);
    const [player] = await this.database.query(
      queriesFor.avatarFor(id).compile(),
    );
    const key = player?.avatar_key;
    const missing = () =>
      apiError(404, "AVATAR_NOT_FOUND", "This photo is unavailable.");
    if (!key || key !== `${id}/${version}`) throw missing();
    const response = await avatarStorage(key, "GET");
    if (response.status === 404) throw missing();
    return new StreamableFile(new Uint8Array(await response.arrayBuffer()), {
      type: "image/webp",
    });
  }

  @Post("players")
  async register(
    @Headers(identityHeader) identity: string | undefined,
    @Body() registration: Registration,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { player, created } = await this.players.register(
      identity,
      registration,
    );
    response.statusCode = created ? 201 : 200;
    return { player };
  }

  @Get("players")
  async list(@Headers(identityHeader) identity: string | undefined) {
    await this.players.require(identity);
    const rows = await this.database.query(queriesFor.listPlayers().compile());
    return { players: rows.map(publicPlayer) };
  }
}
