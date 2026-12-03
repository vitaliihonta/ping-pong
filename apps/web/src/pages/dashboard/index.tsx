import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/shared/ui/badge";

async function fetchApiHealth(signal: AbortSignal) {
  const response = await fetch("/api/health", { signal });

  if (!response.ok) {
    throw new Error(`Health request returned HTTP ${response.status}`);
  }

  const health: unknown = await response.json();

  if (
    typeof health !== "object" ||
    health === null ||
    !("status" in health) ||
    health.status !== "ok"
  ) {
    throw new Error("Unexpected health response");
  }

  return health.status;
}

export function Dashboard() {
  const health = useQuery({
    queryKey: ["api", "health"],
    queryFn: ({ signal }) => fetchApiHealth(signal),
    retry: false,
  });
  const status = health.isPending
    ? "Checking connection"
    : health.isError
      ? "API unavailable"
      : "API connected";

  return (
    <main className="mx-auto max-w-4xl px-6 py-12 sm:py-20">
      <h1 className="mb-6 text-4xl font-semibold tracking-tight">Ping Pong</h1>
      <section
        aria-labelledby="connection-heading"
        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-5 text-card-foreground"
      >
        <h2 id="connection-heading" className="font-medium">
          Backend connection
        </h2>
        <span role="status">
          <Badge variant={health.isError ? "destructive" : "secondary"}>
            {status}
          </Badge>
        </span>
      </section>
    </main>
  );
}
