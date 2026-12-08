import { cachedOnActivity } from '../../../../activity/cachedOnActivity.ts';
import type { ReadLastActivities } from '../../../../activity/createLastActivities.ts';
import { recentReads } from '../../../../api/recentReads.ts';
import { queuedWatchHistory } from './fetchWatchHistory.ts';
import { allTimeChart } from './watchChart.ts';
import type { HistoryRequest } from './WatchTimeView.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

type Params = {
  history: HistoryRequest;
  /** The browser's signed-in fetch. */
  signedIn: typeof fetch;
  plain?: typeof fetch;
  activities: ReadLastActivities;
  cache?: Pick<Parameters<typeof cachedOnActivity>[0], 'storage' | 'now'>;
  memory?: Pick<typeof recentReads, 'read'>;
};

/**
 * The All Time chart, read when its box scrolls into view. Your own is saved until your plays move; someone else's is
 * kept in memory for a few minutes. A span that fails fails the chart, and nothing is kept.
 */
export async function loadAllTimeChart({
  history,
  signedIn,
  plain = globalThis.fetch,
  activities,
  cache = {},
  memory = recentReads,
}: Params) {
  const { id, joinedAt, today, perPlay, self, access } = history;
  const read = async () => {
    const spans = await queuedWatchHistory({ id, joinedAt, today, fetch: access === 'viewer' ? signedIn : plain });
    return spans.map(({ label, plays }) => {
      if (plays === null) throw new Error(`No play count for ${label}`);
      return { label, plays };
    });
  };

  const spans = self
    ? await cachedOnActivity({
        name: 'profile-watch-history',
        activities,
        user: id,
        key: (latest) => [latest.movies.watched_at, latest.episodes.watched_at, joinedAt, today],
        read,
        maxAgeMs: DAY_MS,
        ...cache,
      })
    : await memory.read(`profile:${id}:${access}:watch-history`, read);
  return allTimeChart(spans, perPlay);
}
