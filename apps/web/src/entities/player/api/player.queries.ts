import { queryOptions } from "@tanstack/react-query";
import { fetchCurrentPlayer, fetchPlayers } from "./player.client";

export const currentPlayerQuery = queryOptions({
  queryKey: ["me"],
  queryFn: ({ signal }) => fetchCurrentPlayer(signal),
});

export const playersQuery = queryOptions({
  queryKey: ["players"],
  queryFn: ({ signal }) => fetchPlayers(signal),
});
