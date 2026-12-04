import { ApiError, request } from "@/shared/api/request";
import type { Player, Profile } from "../model/player";

type CurrentPlayer = { player: Profile } | { player: null; email: string };

export async function fetchCurrentPlayer(signal: AbortSignal) {
  try {
    return await request<CurrentPlayer>("me", { signal });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return request<CurrentPlayer>("session/registration", { signal });
  }
}

export function fetchPlayers(signal: AbortSignal) {
  return request<{ players: Player[] }>("players", { signal });
}

export async function registerPlayer(body: { displayName: string }) {
  await request("session/registration", { body });
  return request<{ player: Profile }>("me");
}

export function saveAvatar(photo: File | null) {
  return photo
    ? request<{ player: Profile }>("me/avatar", { photo })
    : request<{ player: Profile }>("me/avatar/remove", { body: {} });
}
