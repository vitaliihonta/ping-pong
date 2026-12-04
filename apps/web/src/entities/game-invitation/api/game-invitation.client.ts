import { request } from "@/shared/api/request";

export type GameInvitation = {
  id: string;
  competitionId: string;
  competitionName: string;
  gameId: string;
};

export function listGameInvitations(signal: AbortSignal) {
  return request<{ invitations: GameInvitation[] }>("game-invitations", {
    signal,
  });
}

export function acknowledgeGameInvitation(id: string) {
  return request<{ acknowledged: true }>(
    `game-invitations/${encodeURIComponent(id)}/acknowledge`,
    { body: {} },
  );
}
