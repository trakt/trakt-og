// Without a usable `Retry-After`, a 429 pauses this long.
const FALLBACK_SECONDS = 60;

// A blocked CORS preflight never comes back as a 429, `fetch` throws. This many throws this close together are the block.
const BLOCKED_FAILURES = 3;
const BLOCKED_WINDOW_MS = 5_000;
const BLOCKED_PAUSE_SECONDS = 30;

let until = 0;
let failures: number[] = [];

function start(retryAfter: string | null, now = Date.now()) {
  const seconds = Number(retryAfter);
  until = now + (Number.isFinite(seconds) && seconds > 0 ? seconds : FALLBACK_SECONDS) * 1000;
}

/**
 * How long the browser holds its API requests after a 429. Requests sent while the API (or the firewall in front of
 * it) is refusing them only extend the block, and it covers every Trakt app on the same connection.
 */
export const rateLimitPause = {
  /** Whole seconds left, or 0 when requests may go out. */
  remaining(now = Date.now()): number {
    return Math.max(0, Math.ceil((until - now) / 1000));
  },
  /** Starts a pause from a 429's `Retry-After`, in seconds. */
  start,
  /** Counts a request that threw instead of answering; enough of them in a row start a pause. */
  networkFailed(now = Date.now()) {
    failures = [...failures.filter((at) => now - at < BLOCKED_WINDOW_MS), now];
    if (failures.length < BLOCKED_FAILURES) return;

    failures = [];
    start(String(BLOCKED_PAUSE_SECONDS), now);
  },
  /** A request that got an answer ends the run of failures. */
  answered() {
    failures = [];
  },
};
