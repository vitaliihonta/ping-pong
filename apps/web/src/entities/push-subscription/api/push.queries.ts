import { queryOptions } from "@tanstack/react-query";
import { currentPushSubscription } from "../model/push";

export const pushSubscriptionQuery = queryOptions({
  queryKey: ["push-subscription"],
  queryFn: async () => (await currentPushSubscription())?.endpoint ?? null,
  staleTime: Infinity,
});
