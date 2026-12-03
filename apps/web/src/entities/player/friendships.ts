import { queryOptions } from "@tanstack/react-query";
import { request } from "@/shared/api/request";

type Relationship = {
  playerId: string;
  status: "incoming" | "outgoing" | "friends";
};

export const friendshipsQuery = (viewerId: string) =>
  queryOptions({
    queryKey: ["friendships", viewerId],
    queryFn: ({ signal }) =>
      request<{ relationships: Relationship[] }>("me/friendships", { signal }),
  });

export function updateFriendship({
  playerId,
  action,
}: {
  playerId: string;
  action: "request" | "accept";
}) {
  return request<Relationship>(
    `me/friendships/${encodeURIComponent(playerId)}/${action}`,
    { body: {} },
  );
}
