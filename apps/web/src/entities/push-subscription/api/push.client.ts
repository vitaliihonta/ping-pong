import { request } from "@/shared/api/request";

export type PushSubscriptionBody = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export function fetchPushPublicKey() {
  return request<{ publicKey: string }>("push/public-key");
}

export function savePushSubscription(body: PushSubscriptionBody) {
  return request<void>("push/subscriptions", { body });
}

export function deletePushSubscription(endpoint: string) {
  return request<void>("push/subscriptions", {
    method: "DELETE",
    body: { endpoint },
  });
}
