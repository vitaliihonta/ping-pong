import { queryOptions } from "@tanstack/react-query";
import { listGameInvitations } from "./game-invitation.client";

export const gameInvitationsQuery = (viewerId: string) =>
  queryOptions({
    queryKey: ["game-invitations", viewerId],
    queryFn: ({ signal }) => listGameInvitations(signal),
    refetchInterval: 15_000,
    gcTime: 0,
  });
