import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  abandonGame,
  awardPoint,
  type Competition,
  type CompetitionGame,
  competitionGameHref,
  competitionHref,
  competitionQuery,
  createRematch,
  displayName,
  gameResult,
  type PointAction,
} from "@/entities/competition/api";
import { Avatar } from "@/entities/player/avatar";
import { ApiError } from "@/shared/api/request";
import { RequestError } from "@/shared/ui/request-state";
import { StatusBadge } from "@/shared/ui/status-badge";
import { CompetitionView } from "./view";

function GameClock({ game }: { game: CompetitionGame }) {
  const running = game.status === "in_progress";
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [running]);
  const start = Date.parse(game.createdAt);
  const end = running ? now : Date.parse(game.endedAt ?? "");
  if (!Number.isFinite(end - start))
    return (
      <span className="text-sm text-muted-foreground">
        Duration unavailable
      </span>
    );
  const elapsed = Math.max(0, Math.floor((end - start) / 1000));
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  return (
    <span
      className="uchiha-clock"
      data-running={running}
      role="timer"
      aria-label={
        running ? "Elapsed game time, running" : "Elapsed game time, stopped"
      }
    >
      {minutes}:{seconds}
    </span>
  );
}

function playerTint(name: string) {
  return (
    [...name].reduce(
      (hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0,
      0,
    ) % 5
  );
}

function Scoreboard({
  competition,
  game,
  playerId,
}: {
  competition: Competition;
  game: CompetitionGame;
  playerId: string;
}) {
  const client = useQueryClient();
  const confirmAbandon = useRef<HTMLDialogElement>(null);
  const [observedLive, setObservedLive] = useState(
    game.status === "in_progress",
  );
  const navigate = useNavigate();
  const queryKey = competitionQuery(competition.id).queryKey;
  useEffect(() => {
    if (game.status === "in_progress") setObservedLive(true);
  }, [game.status]);
  async function saveGame(saved: CompetitionGame) {
    await client.cancelQueries({ queryKey });
    client.setQueryData<Competition>(
      queryKey,
      (current) =>
        current && {
          ...current,
          games: current.games.map((item) =>
            item.id === saved.id ? saved : item,
          ),
        },
    );
    return client.invalidateQueries({ queryKey });
  }
  const abandon = useMutation({
    mutationFn: () => abandonGame(competition.id, game.id),
    onSuccess: (saved) => {
      confirmAbandon.current?.close();
      return saveGame(saved);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  const point = useMutation({
    mutationFn: (action: PointAction) =>
      awardPoint(competition.id, game.id, action),
    onSuccess: saveGame,
    onError: () => client.invalidateQueries({ queryKey }),
  });

  const rematch = useMutation({
    mutationFn: () => createRematch(competition.id, game.id),
    onSuccess: async (created) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<Competition>(queryKey, (current) =>
        current && !current.games.some((item) => item.id === created.id)
          ? { ...current, games: [...current.games, created] }
          : current,
      );
      void client.invalidateQueries({ queryKey });
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });

  const organize = playerId === competition.organizer.id;
  const canScore =
    organize && competition.status === "open" && game.status === "in_progress";
  const totalPoints = game.players.reduce(
    (total, player) => total + player.score,
    0,
  );
  const reminderInterval = game.target === 11 ? 2 : 5;
  const switchHands =
    game.status === "in_progress" &&
    totalPoints > 0 &&
    totalPoints % reminderInterval === 0;
  const retryAction =
    point.error &&
    (!(point.error instanceof ApiError) ||
      point.error.status === 0 ||
      point.error.status >= 500 ||
      point.error.status < 400)
      ? point.variables
      : undefined;

  return (
    <section aria-label="Scoreboard" className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-semibold">
          First to {game.target} · Win by 2
        </p>
        {game.status !== "in_progress" && <StatusBadge status={game.status} />}
        <GameClock game={game} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {game.players.map((player) => {
          const name = displayName(competition, player.id);
          const member = competition.roster.find(({ id }) => id === player.id);
          const winner = game.winnerId === player.id;
          const runnerUp = game.status === "finished" && !winner;
          return (
            <div
              key={player.id}
              className="uchiha-score-panel"
              data-tint={playerTint(name)}
              data-runner-up={runnerUp || undefined}
            >
              <Avatar player={member ?? { displayName: name }} />
              <h2 className="uchiha-player-name">{name}</h2>
              <p className="uchiha-score">
                {player.score}
                {winner && (
                  <>
                    <span className="sr-only"> · Winner</span>
                    <span
                      className="uchiha-halo"
                      data-animate={observedLive || undefined}
                      aria-hidden="true"
                    >
                      {[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map((spark) => (
                        <i key={spark} />
                      ))}
                    </span>
                  </>
                )}
              </p>
              {canScore && (
                <button
                  type="button"
                  className="action mt-auto w-full max-w-36"
                  aria-label={`Add one point for ${name}`}
                  onClick={() => {
                    if (
                      !point.isPending &&
                      !abandon.isPending &&
                      !retryAction
                    ) {
                      point.mutate({
                        playerId: player.id,
                        actionId: crypto.randomUUID(),
                      });
                    }
                  }}
                  disabled={
                    point.isPending || abandon.isPending || Boolean(retryAction)
                  }
                >
                  +1
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div role="status" className="wrap-anywhere font-semibold">
        <span className={game.tied ? undefined : "sr-only"}>
          {gameResult(competition, game)}
        </span>
        <span className="sr-only">
          . Score {game.players.map(({ score }) => score).join(" to ")}.
        </span>
        {point.isPending && (
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            Saving point…
          </span>
        )}
        {switchHands && (
          <p className="rounded-md bg-[var(--uchiha-live)] px-3 py-2 text-center text-[var(--uchiha-live-text)]">
            Switch hands
          </p>
        )}
      </div>
      {point.error && (
        <RequestError
          error={point.error}
          {...(retryAction && { retry: () => point.mutate(retryAction) })}
        />
      )}
      {canScore && (
        <div className="flex justify-center">
          <button
            type="button"
            className="action"
            disabled={point.isPending || abandon.isPending}
            onClick={() => confirmAbandon.current?.showModal()}
          >
            Abandon game
          </button>
        </div>
      )}
      <dialog
        ref={confirmAbandon}
        aria-labelledby="abandon-game-title"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-card p-5 backdrop:bg-black/50"
        onCancel={(event) => {
          if (abandon.isPending) event.preventDefault();
        }}
      >
        <h2 id="abandon-game-title" className="text-lg font-semibold">
          Abandon this game?
        </h2>
        <p className="my-3">
          The score and elapsed time will be saved. Other games can continue.
        </p>
        {abandon.error && <RequestError error={abandon.error} />}
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="min-h-11 rounded-md border px-4"
            disabled={abandon.isPending}
            onClick={() => confirmAbandon.current?.close()}
          >
            Keep playing
          </button>
          <button
            type="button"
            className="action"
            disabled={abandon.isPending || !canScore}
            onClick={() => abandon.mutate()}
          >
            {abandon.isPending ? "Abandoning…" : "Abandon game"}
          </button>
        </div>
      </dialog>
      {rematch.error && <RequestError error={rematch.error} />}
      {organize &&
        competition.status === "open" &&
        game.status === "finished" && (
          <button
            type="button"
            className="action mx-auto flex"
            disabled={rematch.isPending}
            onClick={() => {
              if (!rematch.isPending) {
                rematch.mutate(undefined, {
                  onSuccess: (created) =>
                    navigate(competitionGameHref(competition.id, created.id)),
                });
              }
            }}
          >
            {rematch.isPending ? "Starting rematch…" : "Rematch"}
          </button>
        )}
    </section>
  );
}

export function CompetitionScoreboard({ playerId }: { playerId: string }) {
  const { id = "", gameId } = useParams();
  return (
    <CompetitionView
      backTo={competitionHref(id)}
      backLabel="Back to competition"
    >
      {(competition) => {
        const game = competition.games.find((item) => item.id === gameId);
        return (
          <>
            {game ? (
              <Scoreboard
                key={game.id}
                competition={competition}
                game={game}
                playerId={playerId}
              />
            ) : (
              <p role="alert">
                This game could not be found in the competition.
              </p>
            )}
          </>
        );
      }}
    </CompetitionView>
  );
}
