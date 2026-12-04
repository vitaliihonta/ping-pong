const maxSubscribers = 24;
const heartbeatMs = 15_000;
const leaseMs = 120_000;
const encoder = new TextEncoder();

export class CompetitionEventRelay {
  #subscribers = new Set();

  subscribe(remainingMs = leaseMs) {
    if (remainingMs <= 0 || !Number.isFinite(remainingMs)) {
      return new Response(null, { status: 403 });
    }
    if (this.#subscribers.size >= maxSubscribers) {
      return new Response("Live updates are busy", { status: 503 });
    }

    let remove;
    const body = new ReadableStream(
      {
        start: (controller) => {
          const send = (frame) => {
            if (controller.desiredSize <= 0) {
              remove();
              controller.close();
              return;
            }
            controller.enqueue(encoder.encode(frame));
          };
          const heartbeat = setInterval(
            () => send("event: heartbeat\ndata: {}\n\n"),
            heartbeatMs,
          );
          const expiry = setTimeout(
            () => {
              remove();
              controller.close();
            },
            Math.min(leaseMs, remainingMs),
          );
          remove = () => {
            clearInterval(heartbeat);
            clearTimeout(expiry);
            this.#subscribers.delete(send);
          };
          this.#subscribers.add(send);
          send("event: ready\ndata: {}\n\n");
        },
        cancel: () => remove(),
      },
      { highWaterMark: 4 },
    );

    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "private, no-store, no-transform",
      },
    });
  }

  publish(revision) {
    const frame = `event: competition-changed\ndata: ${JSON.stringify({ revision })}\n\n`;
    for (const send of this.#subscribers) send(frame);
  }
}
