const competitionIdHeader = "X-Ping-Pong-Competition-Id";
const revisionHeader = "X-Ping-Pong-Competition-Revision";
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
  const identity = await ctx.access?.getIdentity();
  const email = identity?.email?.trim().toLowerCase();

  if (!email) {
    return new Response("Access required", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const origin = request.headers.get("Origin");
  const url = new URL(request.url);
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

  if (
    url.pathname.startsWith("/api/competitions/") &&
    /\/events\/?$/.test(url.pathname)
  ) {
    return subscribe(
      request,
      env,
      email,
      accessExpiry(request, email),
      url,
      origin,
    );
  }

  const response = await forwardToContainer(request, env, email);
  const revisionText = response.headers.get(revisionHeader);
  const competitionId = mutationPath.exec(url.pathname)?.[1]?.toLowerCase();
  const savedId = response.headers.get(competitionIdHeader);
  if (
    env.COMPETITION_LIVE === "1" &&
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

// Access has already authenticated this invocation. Its assertion can only
// shorten the stream lease. It never grants access or travels to the relay.
function accessExpiry(request, email) {
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
  const parts = assertion?.split(".");
  if (parts?.length !== 3 || parts[1].length > 32_768) return undefined;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)),
      ),
    );
    if (
      typeof payload.email !== "string" ||
      payload.email.trim().toLowerCase() !== email
    )
      return undefined;
    return Number.isSafeInteger(payload.exp) ? payload.exp : undefined;
  } catch {
    return undefined;
  }
}

async function subscribe(request, env, email, expiresAt, url, origin) {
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
  const lease = Number.isSafeInteger(expiresAt)
    ? expiresAt * 1_000 - Date.now()
    : undefined;
  if (lease !== undefined && lease <= 0) {
    return privateResponse(new Response(null, { status: 403 }));
  }
  const detailUrl = new URL(`/api/competitions/${competitionId}`, url);
  const authorized = await forwardToContainer(
    new Request(detailUrl),
    env,
    email,
  );
  if (!authorized.ok) return privateResponse(authorized);
  await authorized.body?.cancel();
  if (env.COMPETITION_LIVE !== "1") {
    return privateResponse(
      new Response("event: disabled\ndata: {}\n\n", {
        headers: { "Content-Type": "text/event-stream; charset=utf-8" },
      }),
    );
  }
  const relayUrl = new URL("https://competition-events.internal/subscribe");
  if (Number.isSafeInteger(expiresAt))
    relayUrl.searchParams.set("expires", String(expiresAt));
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

function forwardToContainer(request, env, email) {
  const forwarded = new Request(request);
  forwarded.headers.delete("Cf-Access-Jwt-Assertion");
  forwarded.headers.delete("Cookie");
  forwarded.headers.delete("Authorization");
  forwarded.headers.delete(revisionHeader);
  forwarded.headers.delete(competitionIdHeader);
  forwarded.headers.set("X-Ping-Pong-Verified-Email", email);
  return env.PING_PONG.getByName("app").fetch(forwarded);
}
