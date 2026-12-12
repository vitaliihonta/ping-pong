import { Inject, Injectable } from "@nestjs/common";
import { apiError } from "../api-errors.ts";
import { verifiedEmail } from "../identity.ts";
import { effectiveRallies, type FinishedGame } from "./game-metrics.ts";
import { headToHead } from "./head-to-head.ts";
import { StatsDao } from "./persistence/stats.dao.ts";

function requireViewer(rows: readonly { viewer_id: string }[]) {
  const viewerId = rows[0]?.viewer_id;
  if (!viewerId) {
    throw apiError(
      403,
      "REGISTRATION_REQUIRED",
      "Register a player profile to continue.",
    );
  }
  return viewerId;
}

@Injectable()
export class StatsService {
  constructor(@Inject(StatsDao) private readonly dao: StatsDao) {}

  async opponents(identity: string | undefined) {
    const rows = await this.dao.opponents(verifiedEmail(identity));
    requireViewer(rows);
    return {
      opponents: rows.flatMap(({ opponent_id, display_name }) =>
        opponent_id && display_name
          ? [{ id: opponent_id, displayName: display_name }]
          : [],
      ),
    };
  }

  async headToHead(
    identity: string | undefined,
    opponentId: string,
    timeZone?: string,
  ) {
    const opponent = opponentId.toLowerCase();
    const rows = await this.dao.pairHistory(verifiedEmail(identity), opponent);
    const viewer = requireViewer(rows);
    const groups = Map.groupBy(rows, (row) => row.game_id);
    const games: FinishedGame[] = [];
    let excludedGames = 0;
    for (const [id, history] of groups) {
      const [game] = history;
      if (!id || !game) continue;
      if (game.status !== "finished") {
        excludedGames++;
        continue;
      }
      if (
        !game.competition_id ||
        !game.target ||
        !game.created_at ||
        (game.winner_id !== viewer && game.winner_id !== opponent)
      ) {
        throw new Error("Invalid finished game in analytics");
      }
      const commands = history.map((row) => {
        if (!row.command_id || !row.kind || !row.occurred_at) {
          throw new Error("Missing effect for a finished game's command");
        }
        return {
          player_id: row.player_id,
          target_command_id: row.target_command_id,
          command_id: row.command_id,
          kind: row.kind,
          occurred_at: row.occurred_at,
        };
      });
      games.push({
        id,
        competitionId: game.competition_id,
        target: game.target,
        createdAt: game.created_at,
        winner: game.winner_id === viewer ? "v" : "o",
        rallies: effectiveRallies(commands, viewer, opponent),
      });
    }
    return { ...headToHead(games, timeZone), excludedGames };
  }
}
