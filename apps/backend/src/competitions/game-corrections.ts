import type {
  CompetitionGameHistoryRow,
  GameProjection,
} from "./persistence/competitions.dao.ts";
import type { CorrectionCommandRow } from "./persistence/game-history.queries.ts";

export function correctionTargets(commands: readonly CorrectionCommandRow[]) {
  const applied: CorrectionCommandRow[] = [];
  const undone: CorrectionCommandRow[] = [];
  // Commands arrive in the order of their first recorded effect.
  for (const command of commands) {
    switch (command.kind) {
      case "award_point":
      case "abandon":
        applied.push(command);
        undone.length = 0;
        break;
      case "undo": {
        const target = applied.pop();
        if (!target || target.command_id !== command.target_command_id) {
          throw new Error("Invalid undo in game history");
        }
        undone.push(target);
        break;
      }
      case "redo": {
        const target = undone.pop();
        if (!target || target.command_id !== command.target_command_id) {
          throw new Error("Invalid redo in game history");
        }
        applied.push(target);
        break;
      }
    }
  }
  return { undo: applied.at(-1), redo: undone.at(-1) };
}

function targetView(target: CorrectionCommandRow | undefined) {
  if (!target) return null;
  return {
    targetId: target.command_id,
    label:
      target.kind === "abandon"
        ? "Abandon game"
        : `Point for ${target.player_name}`,
  };
}

export function correctionView(
  game: CompetitionGameHistoryRow,
  commands: readonly CorrectionCommandRow[],
) {
  const targets = game.corrections_locked
    ? { undo: undefined, redo: undefined }
    : correctionTargets(commands);
  return {
    version: game.history_version,
    undo: targetView(targets.undo),
    redo: targetView(targets.redo),
  };
}

export function applyCorrection(
  game: CompetitionGameHistoryRow,
  target: CorrectionCommandRow,
  kind: "undo" | "redo",
) {
  const undo = kind === "undo";
  const delta = undo ? -1 : 1;
  const endedAt = undo ? null : target.ended_at;
  const projection: GameProjection = {
    first_score:
      game.first_score +
      (target.player_id === game.first_player_id ? delta : 0),
    second_score:
      game.second_score +
      (target.player_id === game.second_player_id ? delta : 0),
    status: endedAt
      ? target.kind === "abandon"
        ? "abandoned"
        : "finished"
      : "in_progress",
    winner_id: endedAt ? target.player_id : null,
    ended_at: endedAt,
  };
  const outcome =
    projection.status === game.status
      ? null
      : projection.status === "in_progress"
        ? "reopened"
        : projection.status;
  return { projection, outcome } as const;
}
