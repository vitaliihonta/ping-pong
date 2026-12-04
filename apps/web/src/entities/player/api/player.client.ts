import { ApiError, request } from "@/shared/api/request";
import { appSessionsEnabled } from "@/shared/api/web-session";
import type { Player, Profile } from "../model/player";

type CurrentPlayer = { player: Profile } | { player: null; email: string };

export async function fetchCurrentPlayer(signal: AbortSignal) {
  try {
    return await request<CurrentPlayer>("me", { signal });
  } catch (error) {
    if (
      !appSessionsEnabled() ||
      !(error instanceof ApiError) ||
      error.status !== 401
    )
      throw error;
    return request<CurrentPlayer>("session/registration", { signal });
  }
}

export function fetchPlayers(signal: AbortSignal) {
  return request<{ players: Player[] }>("players", { signal });
}

export async function registerPlayer(body: {
  displayName: string;
  email: string;
}) {
  if (appSessionsEnabled()) {
    await request("session/registration", {
      body: { displayName: body.displayName },
    });
    return request<{ player: Profile }>("me");
  }
  return request<{ player: Profile }>("players", { body });
}

export function saveAvatar(photo: File | null) {
  return photo
    ? request<{ player: Profile }>("me/avatar", { photo })
    : request<{ player: Profile }>("me/avatar/remove", { body: {} });
}
