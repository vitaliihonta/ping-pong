import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  closeGame,
  type Game,
  gameQuery,
  gamesQuery,
  startGame,
} from "@/entities/game/api";
import { playersQuery } from "@/entities/player/api";
import { Badge } from "@/shared/ui/badge";
import { Loading, RequestError } from "@/shared/ui/request-state";

function GameStatus({ game }: { game: Game }) {
  return (
    <Badge variant={game.status === "open" ? "default" : "secondary"}>
      {game.status === "open" ? "Open" : "Closed"}
    </Badge>
  );
}

function Participants({ game }: { game: Game }) {
  return (
    <dl className="grid gap-2">
      {[
        {
          player: game.creator,
          score: game.finalScore?.creator,
          role: "Creator",
        },
        {
          player: game.opponent,
          score: game.finalScore?.opponent,
          role: "Opponent",
        },
      ].map(({ player, score, role }) => (
        <div
          key={player.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
        >
          <dt className="wrap-anywhere font-medium">
            {player.displayName}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({role})
            </span>
          </dt>
          {score !== undefined && (
            <dd className="font-semibold tabular-nums">{score}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function StartGameForm({ playerId }: { playerId: string }) {
  const players = useQuery(playersQuery);
  const [opponentId, setOpponent] = useState("");
  const client = useQueryClient();
  const navigate = useNavigate();
  const start = useMutation({
    mutationFn: startGame,
    onSuccess: (game) => {
      client.setQueryData(gameQuery(game.id).queryKey, game);
      void client.invalidateQueries({ queryKey: gamesQuery.queryKey });
      navigate(`/games/${game.id}`);
    },
  });
  const opponents =
    players.data?.players.filter(({ id }) => id !== playerId) ?? [];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (opponentId && !start.isPending) start.mutate(opponentId);
  }

  return (
    <section className="panel space-y-3">
      <h2 className="text-lg font-semibold">Start a game</h2>
      {players.isPending ? (
        <Loading>Loading opponents…</Loading>
      ) : players.isError ? (
        <RequestError
          error={players.error}
          retry={() => void players.refetch()}
        />
      ) : opponents.length === 0 ? (
        <p className="text-muted-foreground">
          Another player needs to register before you can start a game.
        </p>
      ) : (
        <form className="grid gap-3" onSubmit={submit}>
          <label className="field">
            Opponent
            <select
              value={opponentId}
              onChange={(event) => setOpponent(event.target.value)}
              required
            >
              <option value="">Choose a player</option>
              {opponents.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.displayName}
                </option>
              ))}
            </select>
          </label>
          {start.error && <RequestError error={start.error} />}
          <button
            type="submit"
            className="action sm:justify-self-start"
            disabled={start.isPending || !opponentId}
          >
            {start.isPending ? "Starting…" : "Start game"}
          </button>
        </form>
      )}
    </section>
  );
}

export function GamesPage({ playerId }: { playerId: string }) {
  const games = useQuery(gamesQuery);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Games</h1>
      <StartGameForm playerId={playerId} />
      {games.isPending ? (
        <Loading>Loading games…</Loading>
      ) : games.isError ? (
        <RequestError error={games.error} retry={() => void games.refetch()} />
      ) : games.data.games.length === 0 ? (
        <p className="text-muted-foreground">No games yet.</p>
      ) : (
        <ul className="grid gap-3">
          {games.data.games.map((game) => (
            <li key={game.id}>
              <Link
                to={`/games/${game.id}`}
                aria-label={`View game: ${game.creator.displayName} vs ${game.opponent.displayName}, ${game.status}`}
                className="panel block space-y-2 hover:border-primary focus-visible:outline-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <time
                    className="text-sm text-muted-foreground"
                    dateTime={game.startedAt}
                  >
                    {new Date(game.startedAt).toLocaleString()}
                  </time>
                  <GameStatus game={game} />
                </div>
                <Participants game={game} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CloseGameForm({ game }: { game: Game }) {
  const [creatorScore, setCreatorScore] = useState("");
  const [opponentScore, setOpponentScore] = useState("");
  const [validationError, setValidationError] = useState("");
  const client = useQueryClient();
  const close = useMutation({
    mutationFn: (scores: { creatorScore: number; opponentScore: number }) =>
      closeGame(game.id, scores),
    onSuccess: (saved) => {
      client.setQueryData(gameQuery(game.id).queryKey, saved);
      void client.invalidateQueries({ queryKey: gamesQuery.queryKey });
    },
    onError: () =>
      client.invalidateQueries({ queryKey: gameQuery(game.id).queryKey }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (close.isPending) return;
    if (
      ![creatorScore, opponentScore].every(
        (score) => /^\d+$/.test(score) && Number.isSafeInteger(Number(score)),
      )
    ) {
      setValidationError("Enter a nonnegative whole number for each score.");
      return;
    }
    setValidationError("");
    close.mutate({
      creatorScore: Number(creatorScore),
      opponentScore: Number(opponentScore),
    });
  }

  return (
    <section className="panel space-y-3">
      <h2 className="text-lg font-semibold">Record final scores</h2>
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field wrap-anywhere">
            {game.creator.displayName} (creator)
            <input
              inputMode="numeric"
              value={creatorScore}
              onChange={(event) => setCreatorScore(event.target.value)}
              required
            />
          </label>
          <label className="field wrap-anywhere">
            {game.opponent.displayName} (opponent)
            <input
              inputMode="numeric"
              value={opponentScore}
              onChange={(event) => setOpponentScore(event.target.value)}
              required
            />
          </label>
        </div>
        <p className="text-sm text-muted-foreground">
          Scores are final once the game is closed.
        </p>
        {validationError && (
          <p role="alert" className="text-destructive">
            {validationError}
          </p>
        )}
        {close.error && <RequestError error={close.error} />}
        <button
          type="submit"
          className="action sm:justify-self-start"
          disabled={close.isPending}
        >
          {close.isPending ? "Saving…" : "Save scores and close game"}
        </button>
      </form>
    </section>
  );
}

export function GameDetail({ playerId }: { playerId: string }) {
  const { id = "" } = useParams();
  const game = useQuery(gameQuery(id));
  return (
    <section className="space-y-4">
      <Link to="/games" className="inline-flex min-h-11 items-center underline">
        Back to games
      </Link>
      <h1 className="text-2xl font-semibold">Game details</h1>
      {game.isPending ? (
        <Loading>Loading game…</Loading>
      ) : !game.data ? (
        <RequestError error={game.error} retry={() => void game.refetch()} />
      ) : (
        <>
          {game.error && (
            <RequestError
              error={game.error}
              retry={() => void game.refetch()}
            />
          )}
          <section aria-label="Game result" className="panel space-y-3">
            <GameStatus game={game.data} />
            <Participants game={game.data} />
            <p className="text-sm text-muted-foreground">
              Started {new Date(game.data.startedAt).toLocaleString()}
            </p>
            {game.data.closedAt && (
              <p className="text-sm text-muted-foreground">
                Closed {new Date(game.data.closedAt).toLocaleString()}
              </p>
            )}
          </section>
          {game.data.status === "open" && game.data.creator.id === playerId && (
            <CloseGameForm key={id} game={game.data} />
          )}
        </>
      )}
    </section>
  );
}
