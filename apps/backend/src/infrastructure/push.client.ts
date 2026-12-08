import { Injectable } from "@nestjs/common";

export type PushMessage =
  | { kind: "switch_hands"; competitionId: string; gameId: string }
  | {
      kind: "takeover";
      competitionId: string;
      gameId: string;
      scorerName: string;
    };

type Delivery = { endpoint: string; status: number };

@Injectable()
export class PushClient {
  publicKey() {
    return process.env.VAPID_PUBLIC_KEY || undefined;
  }

  // The gateway signs and encrypts each message. It returns one push-service
  // status per endpoint, or 0 when the endpoint could not be reached.
  async send(
    subscriptions: readonly {
      endpoint: string;
      p256dh: string;
      auth: string;
    }[],
    message: PushMessage,
  ): Promise<Delivery[]> {
    const response = await fetch("http://ping-pong-push.internal/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscriptions: subscriptions.map(({ endpoint, p256dh, auth }) => ({
          endpoint,
          keys: { p256dh, auth },
        })),
        payload: message,
        ttl: 60,
        urgency: "high",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return [];
    const body = (await response.json().catch(() => null)) as {
      results?: Delivery[];
    } | null;
    return Array.isArray(body?.results) ? body.results : [];
  }
}
