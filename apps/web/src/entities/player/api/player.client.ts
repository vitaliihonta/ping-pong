import { request } from "@/shared/api/request";
import type { Player, Profile } from "../model/player";

type CurrentPlayer = { player: Profile } | { player: null; email: string };

export function fetchCurrentPlayer(signal: AbortSignal) {
  return request<CurrentPlayer>("me", { signal });
}

export function fetchPlayers(signal: AbortSignal) {
  return request<{ players: Player[] }>("players", { signal });
}

export function registerPlayer(body: { displayName: string; email: string }) {
  return request<{ player: Profile }>("players", { body });
}

export function saveAvatar(photo: File | null) {
  return photo
    ? request<{ player: Profile }>("me/avatar", { photo })
    : request<{ player: Profile }>("me/avatar/remove", { body: {} });
}
