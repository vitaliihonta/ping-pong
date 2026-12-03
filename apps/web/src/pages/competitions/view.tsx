import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { type Competition, competitionQuery } from "@/entities/competition/api";
import { Loading, RequestError } from "@/shared/ui/request-state";

export function CompetitionView({
  backTo,
  backLabel,
  compactBack = false,
  children,
}: {
  backTo: string;
  backLabel: string;
  compactBack?: boolean;
  children: (competition: Competition) => ReactNode;
}) {
  const { id = "" } = useParams();
  const query = useQuery(competitionQuery(id));
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <Link
          to={backTo}
          aria-label={compactBack ? backLabel : undefined}
          className={
            compactBack
              ? "inline-flex size-11 items-center justify-center rounded-md border text-2xl hover:bg-secondary"
              : "inline-flex min-h-11 items-center underline"
          }
        >
          {compactBack ? <span aria-hidden="true">←</span> : backLabel}
        </Link>
        {query.data && (
          <button
            type="button"
            className="min-h-11 rounded-md px-3 font-medium hover:bg-secondary disabled:opacity-50"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>
      {query.isPending && <Loading>Loading competition…</Loading>}
      {query.error && (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      )}
      {query.data && children(query.data)}
    </section>
  );
}
