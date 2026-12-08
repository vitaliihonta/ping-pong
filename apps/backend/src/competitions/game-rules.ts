// Keep in sync with GameRules.kt; deploy/fixtures/switch-hands.json covers both.
export function gameOutcome(first: number, second: number, target: number) {
  return Math.max(first, second) >= target && Math.abs(first - second) >= 2
    ? "finished"
    : "in_progress";
}

// Players switch hands with serve rotation: every 2 points to 11, every 5 to
// 21, and every point from deuce.
export function switchHands(first: number, second: number, target: number) {
  const total = first + second;
  return (
    gameOutcome(first, second, target) === "in_progress" &&
    total > 0 &&
    (Math.min(first, second) >= target - 1 ||
      total % (target === 11 ? 2 : 5) === 0)
  );
}
