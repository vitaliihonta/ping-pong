import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  disableSwitchHandsAlerts,
  enableSwitchHandsAlerts,
  needsHomeScreenInstall,
  pushSubscriptionQuery,
  pushSupported,
} from "@/entities/push-subscription";

export function SwitchHandsAlerts() {
  const client = useQueryClient();
  const supported = pushSupported();
  const subscription = useQuery({
    ...pushSubscriptionQuery,
    enabled: supported,
  });
  const settled = () =>
    client.invalidateQueries({ queryKey: pushSubscriptionQuery.queryKey });
  const enable = useMutation({
    mutationFn: enableSwitchHandsAlerts,
    onSettled: settled,
  });
  const disable = useMutation({
    mutationFn: disableSwitchHandsAlerts,
    onSettled: settled,
  });

  if (needsHomeScreenInstall()) {
    return (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        For switch-hands alerts, add this dashboard to your Home Screen: tap
        Share, then Add to Home Screen. Open it from there and sign in.
      </p>
    );
  }
  if (!supported) return null;

  const on =
    Boolean(subscription.data) && Notification.permission === "granted";
  const busy = enable.isPending || disable.isPending || subscription.isPending;
  const error = enable.error ?? disable.error;
  return (
    <div className="grid gap-1">
      <button
        type="button"
        className="nav-link w-full text-left disabled:opacity-50"
        disabled={busy}
        onClick={() => {
          if (busy) return;
          if (on) disable.mutate();
          // Browsers only show the permission prompt from the tap itself.
          else enable.mutate(Notification.requestPermission());
        }}
      >
        {enable.isPending
          ? "Enabling alerts…"
          : disable.isPending
            ? "Turning off alerts…"
            : on
              ? "Turn off switch-hands alerts"
              : "Enable switch-hands alerts"}
      </button>
      <p role="status" className="px-3 text-xs text-muted-foreground">
        {on ? "Switch-hands alerts are on for this device." : ""}
      </p>
      {error && (
        <p role="alert" className="px-3 text-xs text-red-700">
          {error.message}
        </p>
      )}
    </div>
  );
}
