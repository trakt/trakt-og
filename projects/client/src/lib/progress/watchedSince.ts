const MINUTE = 60_000;

/**
 * Whether a watch counts toward a rewatch started at `resetAt`; every watch counts without one. Watches are kept to the
 * minute and a rewatch's start to the second, so the play that starts a rewatch lands seconds before it, in the same
 * minute: that whole minute counts.
 */
export function watchedSince(resetAt: string | undefined): (date: string) => boolean {
  if (!resetAt) return () => true;
  const start = Math.floor(Date.parse(resetAt) / MINUTE) * MINUTE;
  return (date) => Date.parse(date) >= start;
}
