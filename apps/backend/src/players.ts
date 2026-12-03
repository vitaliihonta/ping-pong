import { randomUUID } from "node:crypto";
import type { ServerResponse } from "node:http";
import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Injectable,
  Post,
  Res,
} from "@nestjs/common";
import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";

import { apiError } from "./api-errors.ts";
import { Database } from "./database.ts";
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

export function publicPlayer(row: { id: string; display_name: string }) {
  return { id: row.id, displayName: row.display_name };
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
