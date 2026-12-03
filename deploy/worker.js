import { DurableObject } from "cloudflare:workers";
import { fetchPrivateSite } from "./private-site.js";

const PORT = 8080;
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const STARTUP_TIMEOUT_MS = 25_000;

export class PingPong extends DurableObject {
  starting;

  async fetch(request) {
    const container = this.ctx.container;
    if (!container) {
      return new Response("Service unavailable", { status: 503 });
    }

    try {
      this.starting ??= this.waitForBackend(container).finally(() => {
        this.starting = undefined;
      });
      await this.starting;
    } catch {
      return new Response("Service unavailable", { status: 503 });
    }

    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("Host");
    return container.getTcpPort(PORT).fetch(forwarded);
  }

  async waitForBackend(container) {
    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: "basic",
        enableInternet: true,
        envVars: {
          D1_ACCOUNT_ID: this.env.D1_ACCOUNT_ID ?? "",
          D1_DATABASE_ID: this.env.D1_DATABASE_ID ?? "",
          D1_API_TOKEN: this.env.D1_API_TOKEN ?? "",
        },
      });
    }
    await container.setInactivityTimeout(IDLE_TIMEOUT_MS);

    const port = container.getTcpPort(PORT);
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const response = await port
        .fetch("http://container/api/health", {
          signal: AbortSignal.timeout(1000),
        })
        .catch(() => undefined);
      await response?.body?.cancel();
      if (response?.ok) return;
      await scheduler.wait(250);
    }

    throw new Error("Backend did not become ready");
  }
}

export default { fetch: fetchPrivateSite };
