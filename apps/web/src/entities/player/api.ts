import { queryOptions } from "@tanstack/react-query";
import { request } from "@/shared/api/request";

export interface Player {
  id: string;
  displayName: string;
}

export type Profile = Player & { email: string };
type CurrentPlayer = { player: Profile } | { player: null; email: string };

export const currentPlayerQuery = queryOptions({
  queryKey: ["me"],
  queryFn: ({ signal }) => request<CurrentPlayer>("me", { signal }),
});

export const playersQuery = queryOptions({
  queryKey: ["players"],
  queryFn: ({ signal }) =>
    request<{ players: Player[] }>("players", { signal }),
});

export function registerPlayer(body: { displayName: string; email: string }) {
  return request<{ player: Profile }>("players", { body });
}
