import { request } from "@/shared/api/request";
import type { CompetitionGame } from "../model/competition";
import { competitionGameHref } from "./competition.client";

export function dismissGame(
  id: string,
  gameId: string,
  expectedHistoryVersion: number,
) {
  return request<CompetitionGame>(
    `${competitionGameHref(id, gameId).slice(1)}/dismiss`,
    { body: { expectedHistoryVersion } },
  );
}
