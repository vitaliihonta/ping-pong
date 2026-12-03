import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  currentPlayerQuery,
  type Profile,
  playersQuery,
  saveAvatar,
} from "@/entities/player/api";
import { Avatar } from "@/entities/player/avatar";
import { Loading, RequestError } from "@/shared/ui/request-state";

export function PlayersPage({ profile }: { profile: Profile }) {
  const client = useQueryClient();
  const avatar = useMutation({
    mutationFn: saveAvatar,
    onSuccess: async (saved) => {
      client.setQueryData(currentPlayerQuery.queryKey, saved);
      await client.invalidateQueries();
    },
  });
  const players = useQuery(playersQuery);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Players</h1>
      <section className="panel space-y-3" aria-label="Your profile">
        <h2 className="flex items-center gap-2 font-semibold">
          <Avatar player={profile} /> {profile.displayName}
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="field">
            Profile photo
            <input
              type="file"
              accept="image/*"
              disabled={avatar.isPending}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) avatar.mutate(file);
                event.currentTarget.value = "";
              }}
            />
          </label>
          {profile.avatarUrl && (
            <button
              type="button"
              className="action"
              disabled={avatar.isPending}
              onClick={() => avatar.mutate(null)}
            >
              Remove photo
            </button>
          )}
        </div>
        {avatar.isPending && <Loading>Saving photo…</Loading>}
        {avatar.error && <RequestError error={avatar.error} />}
      </section>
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
            <li
              key={player.id}
              className="flex items-center gap-2 wrap-anywhere py-3"
            >
              <Avatar player={player} /> {player.displayName}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
