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

  const response = await forwardToContainer(request, env, email);
  const headers = new Headers(response.headers);

  headers.set("Cache-Control", "private, no-store");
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
  forwarded.headers.set("X-Ping-Pong-Verified-Email", email);
  return env.PING_PONG.getByName("app").fetch(forwarded);
}
