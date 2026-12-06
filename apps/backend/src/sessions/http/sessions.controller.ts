import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Post,
} from "@nestjs/common";
import { apiError } from "../../api-errors.ts";
import { identityHeader } from "../../identity.ts";
import { issueAccessToken, requireSessionSigning } from "../access-token.ts";
import { RefreshSessionsService } from "../refresh-sessions.service.ts";
import { SessionBootstrapService } from "../session-bootstrap.service.ts";
import { nowSeconds } from "../session-clock.ts";
import { bearerToken } from "./application-session.guard.ts";

const routeHeader = "x-ping-pong-session-route";
const requireRoute = (actual: string | undefined, expected: string) => {
  if (actual !== expected)
    throw apiError(404, "NOT_FOUND", "This route does not exist.");
};

function sessionResponse(
  result: Awaited<ReturnType<SessionBootstrapService["register"]>>,
) {
  const { player, session, refreshToken, expiresAt } = result;
  return {
    kind: "session",
    player,
    access: issueAccessToken(
      { id: session, playerId: player.id, expiresAt },
      nowSeconds(),
    ),
    refresh: `${session}.${refreshToken}`,
    expiresAt,
  };
}

@Controller("session")
export class SessionsController {
  constructor(
    @Inject(SessionBootstrapService)
    private readonly bootstrapService: SessionBootstrapService,
    @Inject(RefreshSessionsService)
    private readonly refresh: RefreshSessionsService,
  ) {}

  @Post("bootstrap")
  @HttpCode(200)
  async bootstrap(
    @Headers(routeHeader) route: string | undefined,
    @Headers(identityHeader) identity: string | undefined,
  ) {
    requireRoute(route, "bootstrap");
    requireSessionSigning();
    const result = await this.bootstrapService.bootstrap(identity);
    return result.kind === "session" ? sessionResponse(result) : result;
  }

  @Get("registration")
  registration(
    @Headers(routeHeader) route: string | undefined,
    @Headers("authorization") authorization: string | undefined,
  ) {
    requireRoute(route, "registration");
    return this.bootstrapService.registrationProfile(
      bearerToken(authorization),
    );
  }

  @Post("registration")
  @HttpCode(200)
  async register(
    @Headers(routeHeader) route: string | undefined,
    @Headers("authorization") authorization: string | undefined,
    @Body("displayName") name: unknown,
  ) {
    requireRoute(route, "registration");
    if (typeof name !== "string")
      throw apiError(400, "INVALID_INPUT", "Enter a display name.");
    requireSessionSigning();
    return sessionResponse(
      await this.bootstrapService.register(bearerToken(authorization), name),
    );
  }

  @Post("refresh")
  @HttpCode(200)
  renew(
    @Headers(routeHeader) route: string | undefined,
    @Headers("authorization") authorization: string | undefined,
    @Body("operationId") operationId: unknown,
  ) {
    requireRoute(route, "refresh");
    if (typeof operationId !== "string")
      throw apiError(400, "INVALID_INPUT", "Provide a valid renewal ID.");
    return this.refresh.renew(bearerToken(authorization), operationId);
  }

  @Post("logout")
  @HttpCode(204)
  async logout(
    @Headers(routeHeader) route: string | undefined,
    @Headers("authorization") authorization: string | undefined,
  ) {
    requireRoute(route, "logout");
    const token = bearerToken(authorization);
    if (token) await this.refresh.signOut(token);
  }
}
