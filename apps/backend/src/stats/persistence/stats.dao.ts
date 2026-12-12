import { Inject, Injectable } from "@nestjs/common";
import { sql } from "kysely";
import type { CompetitionGameRow } from "../../competitions/persistence/competitions.dao.ts";
import type { CorrectionCommandRow } from "../../competitions/persistence/game-history.queries.ts";
import { Database } from "../../infrastructure/database/database.ts";
import { queries } from "../../infrastructure/database/schema.ts";

type OpponentRow = {
  viewer_id: string;
  opponent_id: string | null;
  display_name: string | null;
};

export type TimedCommand = Pick<
  CorrectionCommandRow,
  "command_id" | "kind" | "target_command_id" | "player_id"
> & {
  occurred_at: string;
};

type PairGame = Pick<
  CompetitionGameRow,
  "id" | "competition_id" | "target" | "status" | "winner_id" | "created_at"
>;

export type PairHistoryRow = {
  viewer_id: string;
  game_id: string | null;
} & { [Key in keyof Omit<PairGame, "id">]: PairGame[Key] | null } & {
  [Key in keyof TimedCommand]: TimedCommand[Key] | null;
};

const viewerQuery = (email: string) => sql`
  viewer AS (SELECT id FROM players WHERE email = ${email})`;

@Injectable()
export class StatsDao {
  constructor(@Inject(Database) private readonly database: Database) {}

  opponents(email: string) {
    return this.database.query(
      sql<OpponentRow>`
      WITH ${viewerQuery(email)}, opponents AS (
        SELECT g.second_player_id AS id
        FROM competition_games AS g JOIN viewer AS v ON v.id = g.first_player_id
        WHERE g.status = 'finished'
        UNION
        SELECT g.first_player_id AS id
        FROM competition_games AS g JOIN viewer AS v ON v.id = g.second_player_id
        WHERE g.status = 'finished'
      )
      SELECT v.id AS viewer_id, p.id AS opponent_id, p.display_name
      FROM viewer AS v LEFT JOIN opponents AS o ON 1
      LEFT JOIN players AS p ON p.id = o.id
      ORDER BY p.display_name COLLATE NOCASE, p.id
    `.compile(queries),
    );
  }

  pairHistory(email: string, opponentId: string) {
    return this.database.query(
      sql<PairHistoryRow>`
      WITH ${viewerQuery(email)}, pair AS (
        SELECT g.id, g.competition_id, g.target, g.status, g.winner_id, g.created_at
        FROM competition_games AS g JOIN viewer AS v
        ON (g.first_player_id = v.id AND g.second_player_id = ${opponentId})
          OR (g.second_player_id = v.id AND g.first_player_id = ${opponentId})
      )
      SELECT v.id AS viewer_id, g.id AS game_id, g.competition_id,
        g.target, g.status, g.winner_id, g.created_at,
        c.command_id, c.kind, c.target_command_id,
        json_extract(c.request_json, '$.playerId') AS player_id, e.occurred_at
      FROM viewer AS v
      LEFT JOIN pair AS g ON 1
      LEFT JOIN game_commands AS c ON g.status = 'finished' AND c.game_id = g.id
        AND c.kind IN ('award_point', 'abandon', 'undo', 'redo')
      LEFT JOIN game_events AS e ON e.game_id = c.game_id AND e.command_id = c.command_id
        AND e.kind = CASE c.kind
          WHEN 'award_point' THEN 'point_awarded' WHEN 'abandon' THEN 'abandoned'
          WHEN 'undo' THEN 'undone' WHEN 'redo' THEN 'redone'
        END
      ORDER BY g.created_at, g.id, e.sequence
    `.compile(queries),
    );
  }
}
