import { useQuery } from "@tanstack/react-query";
import { playersQuery } from "@/entities/player/api";
import { Loading, RequestError } from "@/shared/ui/request-state";

export function PlayersPage() {
  const players = useQuery(playersQuery);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Players</h1>
      {players.isPending ? (
        <Loading>Loading players…</Loading>
      ) : players.isError ? (
        <RequestError
          error={players.error}
          retry={() => void players.refetch()}
        />
      ) : (
        <ul className="panel divide-y py-0">
          {players.data.players.map((player) => (
            <li key={player.id} className="wrap-anywhere py-3">
              {player.displayName}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
