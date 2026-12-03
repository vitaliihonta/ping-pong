import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  competitionHref,
  competitionQuery,
  competitionsQuery,
  createCompetition,
} from "@/entities/competition/api";
import { playersQuery } from "@/entities/player/api";
import { Loading, RequestError } from "@/shared/ui/request-state";
import { StatusBadge } from "@/shared/ui/status-badge";

function CreateCompetitionForm({ organizerId }: { organizerId: string }) {
  const players = useQuery(playersQuery);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState([organizerId]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const roster = players.data?.players ?? [];
  const selectedPlayers = roster.filter((player) =>
    selected.includes(player.id),
  );
  const selectedIds = selectedPlayers.map((player) => player.id);
  const [first, second] = selectedPlayers;
  const suggestions = [
    new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
      new Date(),
    ),
  ];
  if (first && second) {
    suggestions.push(
      selectedPlayers.length === 2
        ? `${first.displayName} vs ${second.displayName}`
        : `${first.displayName}, ${second.displayName} +${selectedPlayers.length - 2}`,
    );
  }
  const create = useMutation({
    mutationFn: createCompetition,
    onSuccess: (competition) => {
      client.setQueryData(
        competitionQuery(competition.id).queryKey,
        competition,
      );
      void client.invalidateQueries({ queryKey: competitionsQuery.queryKey });
      navigate(competitionHref(competition.id));
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName && selectedIds.length >= 2 && !create.isPending) {
      create.mutate({ name: trimmedName, playerIds: selectedIds });
    }
  }

  return (
    <form className="panel grid gap-3" onSubmit={submit}>
      <h2 className="text-lg font-semibold">Create a competition</h2>
      {players.isPending ? (
        <Loading>Loading players…</Loading>
      ) : players.isError ? (
        <RequestError
          error={players.error}
          retry={() => void players.refetch()}
        />
      ) : roster.length < 2 ? (
        <p className="text-muted-foreground">
          At least two players must register to create a competition.
        </p>
      ) : (
        <>
          <label className="grid gap-1 text-sm font-medium">
            Competition name
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={create.isPending}
              required
            />
          </label>
          <fieldset
            aria-label="Suggested competition names"
            className="flex flex-wrap gap-2"
          >
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="min-h-11 max-w-full rounded-md border px-3 text-left text-sm wrap-anywhere hover:bg-secondary"
                disabled={create.isPending}
                onClick={() => setName(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </fieldset>
          <fieldset disabled={create.isPending}>
            <legend className="mb-1 text-sm font-medium">
              Choose at least two players
            </legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {roster.map((player) => (
                <label
                  key={player.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 wrap-anywhere"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(player.id)}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setSelected((ids) =>
                        checked
                          ? [...ids, player.id]
                          : ids.filter((id) => id !== player.id),
                      );
                    }}
                  />
                  {player.displayName}
                </label>
              ))}
            </div>
          </fieldset>
          {create.error && <RequestError error={create.error} />}
          <button
            type="submit"
            className="action sm:justify-self-start"
            disabled={
              !name.trim() || selectedIds.length < 2 || create.isPending
            }
          >
            {create.isPending ? "Creating…" : "Create competition"}
          </button>
        </>
      )}
    </form>
  );
}

export function CompetitionsPage({ organizerId }: { organizerId: string }) {
  const competitions = useQuery(competitionsQuery);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Competitions</h1>
      <CreateCompetitionForm key={organizerId} organizerId={organizerId} />
      {competitions.isPending ? (
        <Loading>Loading competitions…</Loading>
      ) : competitions.isError ? (
        <RequestError
          error={competitions.error}
          retry={() => void competitions.refetch()}
        />
      ) : competitions.data.competitions.length === 0 ? (
        <p className="text-muted-foreground">No competitions yet.</p>
      ) : (
        <ul className="grid gap-3">
          {competitions.data.competitions.map((competition) => (
            <li key={competition.id}>
              <Link
                to={competitionHref(competition.id)}
                className="panel block space-y-2 hover:border-primary focus-visible:outline-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 wrap-anywhere font-semibold">
                    {competition.name}
                  </span>
                  <StatusBadge status={competition.status} />
                </div>
                <p className="wrap-anywhere text-sm text-muted-foreground">
                  {competition.roster
                    .map((player) => player.displayName)
                    .join(", ")}
                </p>
                <time
                  dateTime={competition.createdAt}
                  className="block text-sm text-muted-foreground"
                >
                  {new Date(competition.createdAt).toLocaleString()}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
