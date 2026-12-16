import { fetchAwards } from './fetchAwards.ts';
import { type AwardPill, toAwardPill } from './toAwardPill.ts';
import { toAwards } from './toAwards.ts';

/** A summary's awards part for its tag bar. Null without awards, and for a failed read. */
export async function readAwardPill(params: Parameters<typeof fetchAwards>[0]): Promise<AwardPill | null> {
  return toAwardPill(toAwards(await fetchAwards(params)));
}
