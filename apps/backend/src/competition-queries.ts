import { sql } from "kysely";
import type { Database } from "./infrastructure/database/database.ts";
import { queries } from "./infrastructure/database/schema.ts";

type CompetitionRow = {
  id: string;
  name: string;
  revision: number;
  type: "free-form";
  organizer_id: string;
  organizer_name: string;
  organizer_avatar_key: string | null;
  created_at: string;
  ended_at: string | null;
};

type RosterRow = {
  competition_id: string;
  id: string;
  display_name: string;
  avatar_key: string | null;
};

export type CompetitionGameRow = {
  id: string;
  competition_id: string;
  creator_id: string;
  first_player_id: string;
  second_player_id: string;
  target: 11 | 21;
  created_at: string;
  first_score: number;
  second_score: number;
  status: "in_progress" | "finished" | "abandoned";
  winner_id: string | null;
  ended_at: string | null;
};

const competitionView = sql`
  SELECT s.*, p.display_name AS organizer_name, p.avatar_key AS organizer_avatar_key
  FROM competitions AS s JOIN players AS p ON p.id = s.organizer_id`;

const rosterView = sql`
  SELECT r.competition_id, p.id, p.display_name, p.avatar_key
  FROM competition_roster AS r JOIN players AS p ON p.id = r.player_id`;

const rosterOrder = sql`ORDER BY p.display_name, p.id`;

export const competitionQueries = {
  list: () =>
    sql<CompetitionRow>`${competitionView} ORDER BY s.created_at DESC, s.id`,
  find: (id: string) =>
    sql<CompetitionRow>`${competitionView} WHERE s.id = ${id}`,
  listRoster: () => sql<RosterRow>`${rosterView} ${rosterOrder}`,
  revision: (id: string) => sql<{ revision: number }>`
    SELECT revision FROM competitions WHERE id = ${id}`,
  roster: (id: string) =>
    sql<RosterRow>`${rosterView} WHERE r.competition_id = ${id} ${rosterOrder}`,
  games: (id: string) => sql<CompetitionGameRow>`
    SELECT * FROM competition_games WHERE competition_id = ${id} ORDER BY created_at, id`,
  game: (competitionId: string, gameId: string) => sql<CompetitionGameRow>`
    SELECT * FROM competition_games WHERE competition_id = ${competitionId} AND id = ${gameId}`,
  create: (
    id: string,
    name: string,
    organizerId: string,
    createdAt: string,
    roster: string,
  ) => sql<{ id: string }>`
    INSERT INTO competitions (id, name, organizer_id, created_at)
    SELECT ${id}, ${name}, ${organizerId}, ${createdAt}
    WHERE NOT EXISTS (
      SELECT 1 FROM json_each(${roster}) AS member
      WHERE NOT EXISTS (SELECT 1 FROM players WHERE id = member.value)
    )
    RETURNING id`,
  addRoster: (id: string, roster: string) => sql`
    INSERT INTO competition_roster (competition_id, player_id)
    SELECT s.id, member.value
    FROM competitions AS s CROSS JOIN json_each(${roster}) AS member
    WHERE s.id = ${id}`,
  createGame: (game: {
    id: string;
    competitionId: string;
    creatorId: string;
    firstId: string;
    secondId: string;
    target: number;
    createdAt: string;
  }) => sql<CompetitionGameRow>`
    INSERT INTO competition_games (
      id, competition_id, creator_id, first_player_id, second_player_id, target, created_at
    )
    SELECT ${game.id}, id, ${game.creatorId}, ${game.firstId}, ${game.secondId},
           ${game.target}, ${game.createdAt}
    FROM competitions WHERE id = ${game.competitionId} AND ended_at IS NULL
    RETURNING *`,
  abandonGame: (
    id: string,
    gameId: string,
    organizerId: string,
    endedAt: string,
  ) => sql<CompetitionGameRow>`
    UPDATE competition_games SET status = 'abandoned', ended_at = ${endedAt}
    WHERE id = ${gameId} AND competition_id = ${id} AND status = 'in_progress'
      AND EXISTS (
        SELECT 1 FROM competitions WHERE id = ${id}
          AND organizer_id = ${organizerId} AND ended_at IS NULL
      )
    RETURNING *`,
};

const orderedWrites = {
  addPointAction: (point: {
    competitionId: string;
    gameId: string;
    playerId: string;
    actionId: string;
    organizerId: string;
  }) => sql`
    INSERT INTO competition_point_actions (game_id, action_id, player_id)
    SELECT g.id, ${point.actionId}, ${point.playerId}
    FROM competition_games AS g JOIN competitions AS s ON s.id = g.competition_id
    WHERE g.id = ${point.gameId} AND g.competition_id = ${point.competitionId}
      AND s.organizer_id = ${point.organizerId} AND s.ended_at IS NULL
      AND g.status = 'in_progress' AND ${point.playerId} IN (g.first_player_id, g.second_player_id)
    ON CONFLICT (game_id, action_id) DO NOTHING`,
  // Run immediately after addPointAction in the same batch. Only a new
  // action may increment the score, even when two identical requests race.
  applyPoint: (
    gameId: string,
    playerId: string,
    endedAt = new Date().toISOString(),
  ) => sql`
    WITH scores AS (
      SELECT target, first_score + (first_player_id = ${playerId}) AS first,
             second_score + (second_player_id = ${playerId}) AS second
      FROM competition_games WHERE id = ${gameId}
    ), outcome AS (
      SELECT first, second, max(first, second) >= target AND abs(first - second) >= 2 AS won
      FROM scores
    )
    UPDATE competition_games
    SET first_score = outcome.first, second_score = outcome.second,
        status = CASE WHEN outcome.won THEN 'finished' ELSE 'in_progress' END,
        winner_id = CASE WHEN outcome.won THEN ${playerId} END,
        ended_at = CASE WHEN outcome.won THEN ${endedAt} END
    FROM outcome
    WHERE id = ${gameId} AND changes() = 1`,
  pointChanged: () => sql<{ changed: number }>`SELECT changes() AS changed`,
  pointAction: (gameId: string, actionId: string) => sql<{ player_id: string }>`
    SELECT player_id FROM competition_point_actions WHERE game_id = ${gameId} AND action_id = ${actionId}`,
  end: (id: string, organizerId: string, endedAt: string) => sql`
    UPDATE competitions SET ended_at = ${endedAt}
    WHERE id = ${id} AND organizer_id = ${organizerId} AND ended_at IS NULL
    RETURNING id`,
  // Only the transaction that ends the competition can abandon its active games.
  abandonGames: (id: string) => sql`
    UPDATE competition_games SET status = 'abandoned',
      ended_at = (SELECT ended_at FROM competitions WHERE id = ${id})
    WHERE competition_id = ${id} AND status = 'in_progress' AND changes() = 1`,
};

export type { CompetitionRow, RosterRow };

export async function recordPoint(
  database: Database,
  point: Parameters<typeof orderedWrites.addPointAction>[0],
) {
  const [, , [effect], [action], [updated], [version]] = await database.batch([
    orderedWrites.addPointAction(point).compile(queries),
    orderedWrites.applyPoint(point.gameId, point.playerId).compile(queries),
    orderedWrites.pointChanged().compile(queries),
    orderedWrites.pointAction(point.gameId, point.actionId).compile(queries),
    competitionQueries.game(point.competitionId, point.gameId).compile(queries),
    competitionQueries.revision(point.competitionId).compile(queries),
  ]);
  return {
    action,
    updated,
    revision: effect?.changed ? version?.revision : undefined,
  };
}

export async function closeCompetition(
  database: Database,
  id: string,
  organizerId: string,
) {
  const [[closed], , [version]] = await database.batch([
    orderedWrites
      .end(id, organizerId, new Date().toISOString())
      .compile(queries),
    orderedWrites.abandonGames(id).compile(queries),
    competitionQueries.revision(id).compile(queries),
  ]);
  return closed ? version?.revision : undefined;
}
