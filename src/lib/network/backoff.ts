const INITIAL_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 30_000;

export function getReconnectDelay(
  attempt: number,
  random: () => number = Math.random,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const exponential = Math.min(
    INITIAL_RETRY_DELAY_MS * 2 ** Math.min(safeAttempt, 30),
    MAX_RETRY_DELAY_MS,
  );
  const jitter = 0.5 + Math.min(1, Math.max(0, random()));
  return Math.min(MAX_RETRY_DELAY_MS, Math.round(exponential * jitter));
}
