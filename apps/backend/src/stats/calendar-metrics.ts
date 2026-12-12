import { MIN_CALENDAR_GAMES, type Pair, type Side } from "./game-metrics.ts";

export function analyticsTimeZone(value: string | undefined) {
  if (typeof value !== "string" || !value || /^[+-]/.test(value)) return "UTC";
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions()
      .timeZone;
  } catch {
    return "UTC";
  }
}

function isoWeek(year: number, month: number, day: number) {
  const thursday = new Date(Date.UTC(year, month - 1, day));
  thursday.setUTCDate(
    thursday.getUTCDate() + 3 - ((thursday.getUTCDay() + 6) % 7),
  );
  const weekYear = thursday.getUTCFullYear();
  const week =
    1 +
    Math.floor(
      (thursday.getTime() - Date.UTC(weekYear, 0, 1)) /
        (7 * 24 * 60 * 60 * 1000),
    );
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

export function totals() {
  return { games: 0, wins: { v: 0, o: 0 }, points: { v: 0, o: 0 } };
}

type GameResult = { createdAt: string; winner: Side; points: Pair<number> };

export function addResult(
  bucket: ReturnType<typeof totals>,
  { winner, points }: GameResult,
) {
  bucket.games++;
  bucket.wins[winner]++;
  bucket.points.v += points.v;
  bucket.points.o += points.o;
}

export function calendarMetrics(
  games: readonly GameResult[],
  timeZone: string,
) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const weeks = new Map<string, ReturnType<typeof totals>>();
  const months = new Map<string, ReturnType<typeof totals>>();
  const weekdays = new Map<number, ReturnType<typeof totals>>();
  const hours = new Map<number, ReturnType<typeof totals>>();

  function accumulate<Key>(
    buckets: Map<Key, ReturnType<typeof totals>>,
    key: Key,
    game: GameResult,
  ) {
    const bucket = buckets.get(key) ?? totals();
    addResult(bucket, game);
    buckets.set(key, bucket);
  }

  for (const game of games) {
    const parts = Object.fromEntries(
      formatter
        .formatToParts(new Date(game.createdAt))
        .map(({ type, value }) => [type, value]),
    );
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    // Construct a date from local calendar fields so DST cannot shift the ISO week.
    const weekday =
      ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1;
    accumulate(weeks, isoWeek(year, month, day), game);
    accumulate(months, `${parts.year}-${parts.month}`, game);
    accumulate(weekdays, weekday, game);
    accumulate(hours, Number(parts.hour), game);
  }

  function trends(buckets: typeof weeks) {
    return Array.from(buckets, ([period, result]) => ({
      period,
      ...result,
    })).sort((a, b) => a.period.localeCompare(b.period));
  }

  function calendar(buckets: typeof hours) {
    return Array.from(buckets)
      .filter(([, result]) => result.games >= MIN_CALENDAR_GAMES)
      .map(([bucket, result]) => ({
        bucket,
        games: result.games,
        winShare: result.wins.v / result.games,
      }))
      .sort((a, b) => a.bucket - b.bucket);
  }

  return {
    trends: { weeks: trends(weeks), months: trends(months) },
    calendar: { weekdays: calendar(weekdays), hours: calendar(hours) },
  };
}
