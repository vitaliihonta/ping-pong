import { queryOptions } from "@tanstack/react-query";
import { fetchFriendships } from "./friendship.client";

export const friendshipsQuery = (viewerId: string) =>
  queryOptions({
    queryKey: ["friendships", viewerId],
    queryFn: ({ signal }) => fetchFriendships(signal),
  });
