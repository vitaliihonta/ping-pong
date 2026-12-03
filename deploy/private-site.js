import { databaseHealth } from "./database.js";

export async function fetchPrivateSite(request, env, ctx) {
  const ownerEmail = env.ACCESS_EMAIL?.trim().toLowerCase();
  const identity = ownerEmail && (await ctx.access?.getIdentity());

  if (!identity || identity.email?.toLowerCase() !== ownerEmail) {
    return new Response("Access required", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const response =
    new URL(request.url).pathname === "/api/db/health"
      ? await databaseHealth(request, env.DB)
      : await forwardToContainer(request, env);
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

function forwardToContainer(request, env) {
  const forwarded = new Request(request);
  forwarded.headers.delete("Cf-Access-Jwt-Assertion");
  forwarded.headers.delete("Cookie");
  return env.PING_PONG.getByName("app").fetch(forwarded);
}
