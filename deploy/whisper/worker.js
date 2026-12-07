import { DurableObject } from "cloudflare:workers";
import { readVoiceClip } from "../speech-gateway.js";

const portNumber = 8080;
const containerOrigin = "http://container";
const idleTimeoutMs = 5 * 60 * 1_000;
const startupTimeoutMs = 25_000;

export class WhisperContainer extends DurableObject {
  starting;
  transcribing = false;

  async fetch(request) {
    const [, model, action] = new URL(request.url).pathname.split("/");
    if (action === "health") {
      try {
        await this.readyPort(model);
        return Response.json({ status: "ok", model });
      } catch {
        return new Response(null, { status: 503 });
      }
    }

    if (request.headers.get("Content-Type") !== "audio/wav") {
      return new Response(null, { status: 415 });
    }
    let prompt;
    try {
      const encodedPrompt = request.headers.get("X-Whisper-Prompt") ?? "";
      if (encodedPrompt.length > 4096)
        return new Response(null, { status: 400 });
      prompt = decodeURIComponent(encodedPrompt);
      if (prompt.length > 322) return new Response(null, { status: 400 });
    } catch {
      return new Response(null, { status: 400 });
    }
    if (this.transcribing) return new Response(null, { status: 429 });
    this.transcribing = true;
    try {
      const clip = await readVoiceClip(request);
      if (!clip) return new Response(null, { status: 400 });

      const form = new FormData();
      form.set("file", new Blob([clip], { type: "audio/wav" }), "clip.wav");
      form.set("response_format", "json");
      if (prompt) form.set("prompt", prompt);

      const start = performance.now();
      const port = await this.readyPort(model);
      const ready = performance.now();
      const response = await port.fetch(`${containerOrigin}/inference`, {
        method: "POST",
        body: form,
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return new Response(null, { status: 502 });
      }
      const result = await response.json();
      if (typeof result?.text !== "string") {
        return new Response(null, { status: 502 });
      }
      const text = result.text.length <= 500 ? result.text.trim() : "";
      return Response.json(
        { text },
        {
          headers: {
            "Cache-Control": "no-store",
            "Server-Timing": `container;dur=${Math.round(ready - start)}, whisper;dur=${Math.round(performance.now() - ready)}`,
          },
        },
      );
    } catch {
      return new Response(null, { status: 503 });
    } finally {
      this.transcribing = false;
    }
  }

  readyPort(model) {
    this.starting ??= this.waitForWhisper(model).finally(() => {
      this.starting = undefined;
    });
    return this.starting;
  }

  async waitForWhisper(model) {
    const container = this.ctx.container;
    const image = container.images.base;
    const info = await container.inspect();
    if (info?.image && info.image !== image) await container.destroy();
    if (!container.running) {
      container.start({
        image,
        instance: "standard-3",
        enableInternet: false,
        env: { WHISPER_MODEL: model },
      });
    }
    await container.setInactivityTimeout(idleTimeoutMs);
    const port = container.getTcpPort(portNumber);
    const deadline = Date.now() + startupTimeoutMs;
    while (Date.now() < deadline) {
      const response = await port
        .fetch(`${containerOrigin}/health`, {
          signal: AbortSignal.timeout(1_000),
        })
        .catch(() => undefined);
      await response?.body?.cancel();
      if (response?.ok) return port;
      await scheduler.wait(250);
    }
    throw new Error("Whisper did not become ready");
  }
}

export default {
  fetch(request, env) {
    const route = /^\/(base|small)\/(health|transcribe)$/u.exec(
      new URL(request.url).pathname,
    );
    if (!route) return new Response(null, { status: 404 });
    const [, model, action] = route;
    if (request.method !== (action === "health" ? "GET" : "POST")) {
      return new Response(null, { status: 405 });
    }
    return env.WHISPER.get(env.WHISPER.idFromName(model)).fetch(request);
  },
};
