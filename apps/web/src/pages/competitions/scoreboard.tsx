import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import {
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
import { ApiError } from "@/shared/api/request";
import { RequestError } from "@/shared/ui/request-state";
import { CompetitionView } from "./view";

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
  const navigate = useNavigate();
  const queryKey = competitionQuery(competition.id).queryKey;
  const point = useMutation({
    mutationFn: (action: PointAction) =>
      awardPoint(competition.id, game.id, action),
    onSuccess: async (saved) => {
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
    },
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
      <p className="text-sm text-muted-foreground">
        To {game.target} · Win by 2
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {game.players.map((player) => {
          const name = displayName(competition, player.id);
          return (
            <div
              key={player.id}
              className="flex min-w-0 flex-col items-center gap-2 rounded-lg bg-secondary px-2 py-4 text-center"
            >
              <h2 className="max-w-full wrap-anywhere font-semibold">{name}</h2>
              <p className="text-5xl font-semibold tabular-nums">
                {player.score}
              </p>
              {canScore && (
                <button
                  type="button"
                  className="action mt-auto w-full max-w-36"
                  aria-label={`Add one point for ${name}`}
                  onClick={() => {
                    if (!point.isPending && !retryAction) {
                      point.mutate({
                        playerId: player.id,
                        actionId: crypto.randomUUID(),
                      });
                    }
                  }}
                  disabled={point.isPending || Boolean(retryAction)}
                >
                  +1
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p role="status" className="wrap-anywhere font-semibold">
        {gameResult(competition, game)}
        <span className="sr-only">
          . Score {game.players.map(({ score }) => score).join(" to ")}.
        </span>
        {point.isPending && (
          <span className="ml-2 text-sm font-normal text-muted-foreground">
            Saving point…
          </span>
        )}
      </p>
      {point.error && (
        <RequestError
          error={point.error}
          {...(retryAction && { retry: () => point.mutate(retryAction) })}
        />
      )}
      {rematch.error && <RequestError error={rematch.error} />}
      {competition.status === "open" && game.status === "finished" && (
        <button
          type="button"
          className="action"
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
            <h1 className="text-2xl font-semibold">Scoreboard</h1>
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
