import { databaseHealth } from "./database.js";

export async function fetchPrivateSite(request, env, ctx) {
  const identity = await ctx.access?.getIdentity();
  const email = identity?.email?.trim().toLowerCase();

  if (!email) {
    return new Response("Access required", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const response =
    new URL(request.url).pathname === "/api/db/health"
      ? await databaseHealth(request, env.DB)
      : await forwardToContainer(request, env, email);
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
  forwarded.headers.set("X-Ping-Pong-Verified-Email", email);
  return env.PING_PONG.getByName("app").fetch(forwarded);
}
