import { useState } from "react";
import type { Profile, ProfileUpdate } from "@/entities/player";
import { RequestError } from "@/shared/ui/request-state";

export function ProfileEditor({
  profile,
  saving,
  error,
  save,
  cancel,
}: {
  profile: Profile;
  saving: boolean;
  error: Error | null;
  save: (update: ProfileUpdate) => void;
  cancel: () => void;
}) {
  const [original] = useState(profile);
  const [name, setName] = useState(original.displayName);
  const [rows, setRows] = useState(() =>
    original.aliases.map((value) => ({ id: crypto.randomUUID(), value })),
  );
  const displayName = name.trim();
  const aliases = rows.map(({ value }) => value.trim());
  const aliasesChanged =
    aliases.length !== original.aliases.length ||
    aliases.some((alias, index) => alias !== original.aliases[index]);
  const changed: ProfileUpdate = {
    ...(displayName !== original.displayName.trim() && { displayName }),
    ...(aliasesChanged && { aliases }),
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving && Object.keys(changed).length > 0) save(changed);
      }}
    >
      <label className="field max-w-md">
        Display name
        <input
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          maxLength={160}
          required
          disabled={saving}
        />
      </label>
      <fieldset className="space-y-2" disabled={saving}>
        <legend className="font-medium">Spoken aliases</legend>
        <p className="text-sm text-muted-foreground">
          Add up to five names people use for you during voice scoring.
        </p>
        {rows.map(({ id, value }, index) => (
          <div className="flex max-w-md items-end gap-2" key={id}>
            <label className="field min-w-0 flex-1">
              Alias {index + 1}
              <input
                value={value}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  setRows((current) =>
                    current.map((row) =>
                      row.id === id ? { id, value: next } : row,
                    ),
                  );
                }}
                maxLength={40}
                required
              />
            </label>
            <button
              type="button"
              className="action"
              aria-label={`Remove alias ${index + 1}`}
              onClick={() =>
                setRows((current) => current.filter((row) => row.id !== id))
              }
            >
              Remove
            </button>
          </div>
        ))}
        {rows.length < 5 && (
          <button
            type="button"
            className="action"
            onClick={() =>
              setRows([...rows, { id: crypto.randomUUID(), value: "" }])
            }
          >
            Add alias
          </button>
        )}
      </fieldset>
      {error && <RequestError error={error} />}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="action"
          disabled={saving || Object.keys(changed).length === 0}
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
        <button
          type="button"
          className="action"
          onClick={cancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
