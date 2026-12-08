// Shows switch-hands and takeover alerts sent through Web Push.
// Every push must show a notification, or Safari revokes the subscription.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function readPayload(data) {
  try {
    const payload = data?.json();
    return payload && typeof payload === "object" ? payload : {};
  } catch {
    return {};
  }
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function scoreboardPath(competitionId, gameId) {
  if (!competitionId) return "/competitions";
  const competition = `/competitions/${encodeURIComponent(competitionId)}`;
  return gameId
    ? `${competition}/games/${encodeURIComponent(gameId)}`
    : competition;
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event.data);
  const kind = payload.kind === "takeover" ? "takeover" : "switch_hands";
  const scorerName = text(payload.scorerName);
  const title =
    kind === "takeover"
      ? `${scorerName || "Someone else"} is now scoring`
      : "Switch hands";
  const url = scoreboardPath(text(payload.competitionId), text(payload.gameId));
  event.waitUntil(
    self.registration.showNotification(title, {
      // A fresh tag per push, so each alert vibrates instead of replacing the last.
      tag: `${kind}:${Date.now()}:${Math.random().toString(36).slice(2)}`,
      icon: "/icons/icon-192.png",
      vibrate: [400, 200, 400, 200, 400],
      timestamp: Date.now(),
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    text(event.notification.data?.url) || "/competitions",
    self.location.origin,
  ).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open = windows.find((client) => client.url === target);
      if (open) return open.focus();
      const [existing] = windows;
      if (existing) {
        try {
          const focused = await existing.focus();
          const navigated = await focused.navigate(target);
          if (navigated) return navigated;
        } catch {
          // An uncontrolled window cannot navigate; open a new one below.
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
