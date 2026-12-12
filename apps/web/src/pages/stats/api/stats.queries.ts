import { queryOptions } from "@tanstack/react-query";
import { fetchHeadToHead } from "./head-to-head.client";
import { fetchOpponents } from "./opponents.client";

export function opponentsQuery(viewerId: string) {
  return queryOptions({
    queryKey: ["stats", viewerId, "opponents"],
    queryFn: ({ signal }) => fetchOpponents(signal),
  });
}

export function headToHeadQuery(
  viewerId: string,
  opponentId: string,
  timeZone: string,
) {
  return queryOptions({
    queryKey: ["stats", viewerId, "head-to-head", opponentId, timeZone],
    queryFn: ({ signal }) => fetchHeadToHead(opponentId, timeZone, signal),
  });
}
