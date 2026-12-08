import { cachedOnActivity } from '../activity/cachedOnActivity.ts';
import type { ReadLastActivities } from '../activity/createLastActivities.ts';
import type { api } from '../api/api.ts';
import { recapMonthsKey } from './panelCacheKeys.ts';
import type { RecapRibbon } from './RecapRibbon.ts';
import { recapWindows } from './recapWindows.ts';
import { toRecapRibbon } from './toRecapRibbon.ts';
import { dayIn } from '../utils/dayIn.ts';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type FetchRecapRibbonParams = {
  client: ReturnType<typeof api>;
  slug: string;
  timeZone: string;
  now?: Date;
  /** Given, the months gone by are kept until your watched activity moves, so only the current month is read. */
  activities?: ReadLastActivities;
};

/**
 * The dashboard's recap strip, with the viewer's plays in each month of the year so far. The API has no per-month
 * count (Year in Review is one total, and a Month in Review per month is a heavy read), so each month is a one-row
 * history page and its `X-Pagination-Item-Count`, all together. A month that fails fails the strip, since a gap would
 * read as a month with nothing watched.
 */
export async function fetchRecapRibbon({
  client,
  slug,
  timeZone,
  now = new Date(),
  activities,
}: FetchRecapRibbonParams): Promise<RecapRibbon> {
  const windows = recapWindows({ now, timeZone });
  const countMonths = async (months: typeof windows) => {
    const responses = await Promise.all(
      months.map(({ start, end }) =>
        client.users.history.all({ params: { id: 'me' }, query: { start_at: start, end_at: end, limit: 1 } }),
      ),
    );
    if (responses.some(({ status }) => status !== 200)) throw new Error('A month of history did not load');

    return responses.map(({ headers }) => Number(headers.get('x-pagination-item-count')) || 0);
  };

  const closed = windows.filter(({ end }) => Date.parse(end) !== now.getTime());
  const open = windows.slice(closed.length);
  const [closedPlays, openPlays] = await Promise.all([
    activities && closed.length > 0
      ? cachedOnActivity({
          name: 'dashboard-recap-months',
          activities,
          user: slug,
          key: (latest) => recapMonthsKey(latest, closed),
          read: () => countMonths(closed),
          maxAgeMs: WEEK_MS,
        })
      : countMonths(closed),
    countMonths(open),
  ]);
  const plays = [...closedPlays, ...openPlays];
  return toRecapRibbon({ today: dayIn(now.toISOString(), timeZone), plays, spans: windows, slug });
}
