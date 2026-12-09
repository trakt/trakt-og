import type { UserStats } from '../../stats/userStatsSchema.ts';
import { error } from '@sveltejs/kit';
import { canonicalRedirect } from '../../routing/canonicalRedirect.ts';
import { signInRedirect } from '../../auth/signInRedirect.ts';
import { extractPageMeta } from '../../api/extractPageMeta.ts';
import type { PageMeta } from '../../api/PageMeta.ts';
import { itemCount, paged, read, readAll } from '../../api/readAll.ts';
import { visitorDepth } from '../../api/visitorDepth.ts';
import { type FadeHide, parseFadeHide } from '../../components/filters/fadeHide.ts';
import type { DatePreferences } from '../../settings/DatePreferences.ts';
import type { ProfileUser } from '../ProfileUser.ts';
import { readProfileTab } from '../readProfileTab.ts';
import { type HistoryCounts, historyCounts } from './historyCounts.ts';
import { type HistoryFilters, historyFilters, itemHistoryType } from './historyFilters.ts';
import {
  type ChartRow,
  fromWatched,
  isEpisodeChart,
  isShowChart,
  sortCharts,
  toChartsFromPlays,
  toEpisodeCharts,
} from './historyCharts.ts';
import { type HistoryRow, historyRowsSchema, watchedMoviesSchema, watchedShowsSchema } from './historyRowsSchema.ts';
import { type HistorySort, historyPath, historySort } from './historySort.ts';
import { type HistoryType, isHistoryType } from './historyTypes.ts';
import { toChartCard, toHistoryCard, toHistoryDays } from './toHistoryCard.ts';
import { EVERY_PLAY } from './EVERY_PLAY.ts';
import { historyItemBand, type HistoryItemBand } from './historyItemBand.ts';
import { seasonDetails } from './seasonDetails.ts';
import { positiveInt } from '../../utils/positiveInt.ts';

type Params = {
  fetch: typeof fetch;
  locals: { token: string | null };
  params: { id: string; type?: string; sort?: string };
  url: URL;
  cookies: { get: (name: string) => string | undefined };
  parent: () => Promise<{
    profile: ProfileUser;
    stats: UserStats | null;
    user: { readonly slug: string } | null;
    datePreferences: DatePreferences;
  }>;
};

// OG's `per(params[:limit] || 60)`.
const PER_PAGE = 60;
// The worker's MAX_LIMIT.
const MAX_LIMIT = 250;
// ponytail: a filtered chart reads up to 2,000 plays and groups them by show or movie. A long genre or Watch Now
// filter on a heavy account only charts the titles among its 2,000 newest matching plays; page further if anyone notices.
const MAX_PAGES = 8;
// ponytail: the API sorts the watched lists by last watched only, so any other sort reads the whole list and sorts it
// here. Past 5,000 shows or movies, only the 5,000 last watched are sorted.
const MAX_WATCHED_PAGES = 20;

type Fetched = {
  status: number;
  plays: HistoryRow[];
  charts: ChartRow[];
  total: number;
  /** One item's plays when they're charted by episode, and `total` counts the episodes. */
  playCount?: number;
  page: PageMeta;
  /** The API's cap on someone else's history read without a token, or null for the whole of it. */
  depth: number | null;
};

function query(filters: HistoryFilters, page: number, limit: number) {
  return new URLSearchParams({
    extended: 'full',
    page: String(page),
    limit: String(limit),
    ...(filters.startAt && { start_at: filters.startAt }),
    ...(filters.endAt && { end_at: filters.endAt }),
    ...(filters.genre && { genres: filters.genre }),
    ...(filters.watchnow && { watchnow: filters.watchnow }),
  });
}

const historyQuery = (filters: HistoryFilters, page: number, limit: number) =>
  query({ ...filters, startAt: filters.startAt ?? EVERY_PLAY }, page, limit);

const filtered = (filters: HistoryFilters) =>
  Boolean(filters.startAt || filters.endAt || filters.genre || filters.watchnow);

/**
 * One page of history: the plays, or a chart of shows or movies. The Shows tab is always a chart, and Movies is one
 * on any sort but Watched Date. The unfiltered Shows tab on Watched Date is the watched list, which the API pages by
 * last watched. Every other chart reads all of the watched list, or groups the filtered plays when there are filters,
 * since the watched lists take none, and sorts here. One item's plays come one page at a time newest first; any other
 * sort reads all of them, and runs them oldest first or charts them by episode.
 */
async function fetchPage({
  fetch,
  token,
  base,
  type,
  filters,
  sort,
  current,
  limit,
}: {
  fetch: typeof globalThis.fetch;
  token: string | null;
  base: string;
  type: HistoryType;
  filters: HistoryFilters;
  sort: HistorySort;
  current: number;
  limit: number;
}): Promise<Fetched> {
  const empty = { plays: [], charts: [], total: 0, page: extractPageMeta(new Headers(), current), depth: null };
  const invalid = (status: number) => ({ ...empty, status: status === 200 ? 502 : status });

  if (type === 'shows' && !filters.item && !filtered(filters) && sort.by === 'added') {
    const { response, body } = await read(fetch, token, `${base}/watched/shows?${query({}, current, limit)}`);
    const rows = watchedShowsSchema.safeParse(body);
    if (!rows.success) return invalid(response.status);
    return {
      ...empty,
      status: 200,
      charts: rows.data.map(fromWatched).filter(isShowChart),
      total: itemCount(response.headers),
      page: extractPageMeta(response.headers, current),
      depth: visitorDepth(response.headers),
    };
  }

  if ((type === 'shows' || type === 'movies') && !filters.item && (type === 'shows' || sort.by !== 'added')) {
    const all = filtered(filters)
      ? await readAll(
          fetch,
          token,
          (n) => `${base}/history/${type}?${historyQuery(filters, n, MAX_LIMIT)}`,
          MAX_PAGES,
          (body) => historyRowsSchema.safeParse(body).data,
        ).then((read) => ({ ...read, rows: read.rows && toChartsFromPlays(read.rows) }))
      : await readAll(
          fetch,
          token,
          (n) => `${base}/watched/${type}?${query({}, n, MAX_LIMIT)}`,
          MAX_WATCHED_PAGES,
          (body) =>
            (type === 'shows' ? watchedShowsSchema : watchedMoviesSchema).safeParse(body).data?.map(fromWatched),
        );
    if (!all.rows) return invalid(all.status);
    const charts = sortCharts(all.rows, sort);
    const { slice, page } = paged(charts, current, limit);
    return {
      ...empty,
      status: 200,
      charts: slice,
      total: filtered(filters) ? charts.length : (all.total ?? charts.length),
      page,
      depth: all.depth,
    };
  }

  const { item } = filters;
  const path = item ? `/history/${item.type}s/${item.id}` : type === 'all' ? '/history' : `/history/${type}`;
  if (item && (sort.by !== 'added' || sort.how !== 'asc')) {
    const all = await readAll(
      fetch,
      token,
      (n) => `${base}${path}?${historyQuery(filters, n, MAX_LIMIT)}`,
      MAX_PAGES,
      (body) => historyRowsSchema.safeParse(body).data,
    );
    if (!all.rows) return invalid(all.status);
    if (sort.by === 'added') {
      const { slice, page } = paged(all.rows.toReversed(), current, limit);
      return { ...empty, status: 200, plays: slice, total: all.total, page, depth: all.depth };
    }
    const charts = sortCharts(toEpisodeCharts(all.rows), sort);
    const { slice, page } = paged(charts, current, limit);
    return { ...empty, status: 200, charts: slice, total: charts.length, playCount: all.total, page, depth: all.depth };
  }
  const { response, body } = await read(fetch, token, `${base}${path}?${historyQuery(filters, current, limit)}`);
  if (response.status === 404) return { ...empty, status: 404 };
  const depth = visitorDepth(response.headers);
  const rows = historyRowsSchema.safeParse(body);
  if (!rows.success) return invalid(response.status);
  return {
    ...empty,
    status: 200,
    plays: rows.data,
    total: itemCount(response.headers),
    page: extractPageMeta(response.headers, current),
    depth,
  };
}

/**
 * `/users/:id/history(/:type)(/:sort_by/:sort_how)`: newest plays first, as poster cards under day dividers, or a
 * chart of shows or movies in OG's sort. An unknown or default sort segment 301s to the page's own spelling.
 * One read per `readProfileTab`, with the signed-in viewer's token, so a play you just saved shows.
 */
export async function loadHistory({ fetch, locals, params, url, cookies, parent }: Params) {
  const requested: HistoryType = params.type && isHistoryType(params.type) ? params.type : 'all';
  const base = `/users/${encodeURIComponent(params.id)}`;
  const current = positiveInt(url.searchParams.get('page'), 1);
  const limit = Math.min(positiveInt(url.searchParams.get('limit'), PER_PAGE), MAX_LIMIT);
  const layout = parent();
  // A redirect below can leave before the frame is awaited; its own redirect then mustn't go unhandled.
  layout.catch(() => undefined);
  // A bare date is read in the viewer's zone, which waits on the layout. Instants and no range don't.
  const range = [url.searchParams.get('start_at'), url.searchParams.get('end_at')].filter(Boolean);
  const bare = range.some((value) => !/(Z|[+-]\d\d:?\d\d)$/i.test(value ?? ''));
  const known = bare ? await layout : null;
  const filters = historyFilters(url.searchParams, requested, known?.datePreferences.timeZone ?? 'UTC');
  const type = filters.item ? itemHistoryType(filters.item) : requested;
  const sort = historySort(type, params.sort, filters.item);
  canonicalRedirect({
    requested: [`${base}/history`, params.type, params.sort].filter(Boolean).join('/'),
    canonical: `${base}/history${historyPath(type, sort)}`,
    url,
  });

  const request = { base, type, filters, sort, current, limit };
  const {
    frame: { stats, user, datePreferences },
    result,
  } = await readProfileTab({
    fetch,
    token: locals.token,
    frame: known ?? layout,
    read: ({ fetch, token }) => fetchPage({ ...request, fetch, token }),
  });
  // OG sent signed-out visitors past page 1 to sign in.
  if (current > 1 && !user) signInRedirect(url);

  const fadeHide: FadeHide = { fade: parseFadeHide(cookies.get('filter-fade-history')), hide: [] };
  const dividers = cookies.get('filter-hide-dividers') !== '1';
  const shell = { type, filters, sort, fadeHide, dividers, datePreferences };
  // A locked profile shows the frame only.
  if (!result) {
    const counts: HistoryCounts = {};
    return {
      ...shell,
      charted: false,
      screenshots: false,
      days: [],
      counts,
      page: extractPageMeta(new Headers(), current),
      band: undefined,
      depth: null,
    };
  }

  if (result.status === 404) error(404, 'Page Not Found');
  if (result.status !== 200) error(502, 'Trakt is having trouble loading this history.');

  const screenshots = type === 'episodes' || (filters.item !== undefined && filters.item.type !== 'movie');
  const charted = result.charts.length > 0;
  const cards = charted
    ? result.charts.map((row) => toChartCard(row, sort.by, datePreferences))
    : result.plays.map((row) => toHistoryCard(row, { screenshots, datePreferences }));
  const first = result.plays.at(0) ?? result.charts.find(isEpisodeChart);
  const band: HistoryItemBand | undefined = filters.item
    ? historyItemBand(filters.item, first, await seasonDetails(fetch, filters.item, first))
    : undefined;

  return {
    ...shell,
    charted,
    screenshots,
    days: toHistoryDays(cards, datePreferences),
    counts: historyCounts({ type, filters, stats, total: result.total, charted, plays: result.playCount }),
    page: result.page,
    band,
    depth: result.depth,
  };
}
