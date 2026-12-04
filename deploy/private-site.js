import {
  applicationAuthorization,
  applicationRouteAllowed,
  fetchApplicationSessionRoute,
} from "./application-session-routes.js";

const competitionIdHeader = "X-Ping-Pong-Competition-Id";
const revisionHeader = "X-Ping-Pong-Competition-Revision";
const authorizedUntilHeader = "X-Ping-Pong-Authorized-Until";
const competitionIdPattern =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const eventPath = new RegExp(
  `^/api/competitions/(${competitionIdPattern})/events/?$`,
  "i",
);
const mutationPath = new RegExp(
  `^/api/competitions/(${competitionIdPattern})/(?:end|games(?:/${competitionIdPattern}/(?:points|rematch|abandon))?)/?$`,
  "i",
);

export async function fetchPrivateSite(request, env, ctx) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (
    request.method === "POST" &&
    url.pathname.startsWith("/api/") &&
    ((origin !== null && origin !== url.origin) ||
      (origin === null && request.headers.has("Cookie")))
  ) {
    return Response.json(
      {
        code: "ORIGIN_MISMATCH",
        message: "Submit this request from the app origin.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const forward = (source, options) => forwardToContainer(source, env, options);
  const session = await fetchApplicationSessionRoute(
    request,
    env,
    ctx,
    forward,
  );
  if (session) return privateResponse(session);
  const route = applicationRouteAllowed(url.pathname, request.method);
  if (!route) return privateResponse(new Response(null, { status: 404 }));
  if (route === "shell") return privateResponse(await forward(request, {}));
  const credentials = {
    protectedRoute: true,
    authorization: applicationAuthorization(request),
  };

  if (
    url.pathname.startsWith("/api/competitions/") &&
    /\/events\/?$/.test(url.pathname)
  ) {
    return subscribe(request, env, credentials, url, origin);
  }

  const response = await forward(request, credentials);
  const revisionText = response.headers.get(revisionHeader);
  const competitionId = mutationPath.exec(url.pathname)?.[1]?.toLowerCase();
  const savedId = response.headers.get(competitionIdHeader);
  if (
    request.method === "POST" &&
    response.ok &&
    competitionId &&
    savedId === competitionId &&
    revisionText !== null &&
    /^\d+$/.test(revisionText)
  ) {
    const revision = Number(revisionText);
    if (Number.isSafeInteger(revision)) {
      ctx.waitUntil(
        Promise.resolve()
          .then(() =>
            env.COMPETITION_EVENTS.getByName(competitionId).publish(revision),
          )
          .catch(() => console.warn("Competition update notification failed")),
      );
    }
  }

  return privateResponse(response);
}

async function subscribe(request, env, credentials, url, origin) {
  const competitionId = eventPath.exec(url.pathname)?.[1]?.toLowerCase();
  if (request.method !== "GET")
    return privateResponse(new Response(null, { status: 405 }));
  if (!competitionId)
    return privateResponse(new Response(null, { status: 404 }));
  if (
    (origin !== null && origin !== url.origin) ||
    request.headers.get("Sec-Fetch-Site") === "cross-site"
  ) {
    return privateResponse(new Response(null, { status: 403 }));
  }
  const detailUrl = new URL(`/api/competitions/${competitionId}`, url);
  const authorized = await forwardToContainer(
    new Request(detailUrl),
    env,
    credentials,
  );
  if (!authorized.ok) return privateResponse(authorized);
  await authorized.body?.cancel();
  const expiresAt = authorized.headers.get(authorizedUntilHeader);
  if (
    !expiresAt ||
    !/^\d+$/.test(expiresAt) ||
    !Number.isSafeInteger(Number(expiresAt)) ||
    Number(expiresAt) * 1_000 <= Date.now()
  ) {
    return privateResponse(new Response(null, { status: 403 }));
  }
  const relayUrl = new URL("https://competition-events.internal/subscribe");
  relayUrl.searchParams.set("expires", expiresAt);
  try {
    return privateResponse(
      await env.COMPETITION_EVENTS.getByName(competitionId).fetch(
        relayUrl.toString(),
      ),
    );
  } catch {
    return privateResponse(new Response(null, { status: 503 }));
  }
}

function privateResponse(response) {
  const headers = new Headers(response.headers);

  headers.set(
    "Cache-Control",
    headers.get("Content-Type")?.startsWith("text/event-stream")
      ? "private, no-store, no-transform"
      : "private, no-store",
  );
  headers.delete(revisionHeader);
  headers.delete(competitionIdHeader);
  headers.delete(authorizedUntilHeader);
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.delete("X-Powered-By");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function forwardToContainer(
  request,
  env,
  { email, authorization, protectedRoute, sessionRoute },
) {
  const forwarded = new Request(request);
  forwarded.headers.delete("Cf-Access-Jwt-Assertion");
  forwarded.headers.delete("X-Ping-Pong-Require-App-Session");
  forwarded.headers.delete("X-Ping-Pong-Session-Route");
  forwarded.headers.delete("X-Ping-Pong-Verified-Email");
  forwarded.headers.delete(authorizedUntilHeader);
  forwarded.headers.delete("Cookie");
  forwarded.headers.delete("Authorization");
  forwarded.headers.delete(revisionHeader);
  forwarded.headers.delete(competitionIdHeader);
  if (email) forwarded.headers.set("X-Ping-Pong-Verified-Email", email);
  if (authorization) forwarded.headers.set("Authorization", authorization);
  if (protectedRoute)
    forwarded.headers.set("X-Ping-Pong-Require-App-Session", "1");
  if (sessionRoute)
    forwarded.headers.set("X-Ping-Pong-Session-Route", sessionRoute);
  return env.PING_PONG.getByName("app").fetch(forwarded);
}
