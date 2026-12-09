import { rawApiFetch } from '../../api/rawApiFetch.ts';
import { visitorDepth } from '../../api/visitorDepth.ts';
import { watchedItemsSchema } from './watchedItemsSchema.ts';

type Params = {
  fetch: typeof fetch;
  token?: string | null;
  id: string;
  /** The shows' watched episodes too (`extended=progress`), which the worker pages 100 at a time. */
  progress?: boolean;
  /** Past the ranks' 2,000, for stats og counts itself: their minutes need every movie and show. */
  full?: boolean;
};

// The worker's MAX_LIMIT, and its limit for shows with their episodes.
const PAGE_SIZE = 250;
const PROGRESS_PAGE_SIZE = 100;
// ponytail: 2,000 shows or movies (a 1,787-movie account measured 8 pages of about 520 KB, 0.5s each, the seven after
// the first in parallel). Past that, All Time ranks the 2,000 most recently watched; page further if the worker ever
// gets a sort.
const MAX_ITEMS = 2000;
// A ceiling on the full read, so a runaway page count can't fan out without end.
const FULL_MAX_ITEMS = 10000;

async function readWatched({ fetch, token, id, progress = false, full = false }: Params, type: 'shows' | 'movies') {
  const seasons = progress && type === 'shows';
  const limit = seasons ? PROGRESS_PAGE_SIZE : PAGE_SIZE;
  const page = async (n: number) => {
    const extended = seasons ? 'full,progress' : 'full';
    const query = new URLSearchParams({ extended, limit: String(limit), page: String(n) });
    const response = await rawApiFetch({
      fetch,
      token,
      path: `/users/${encodeURIComponent(id)}/watched/${type}?${query}`,
    });
    if (response.status !== 200) return { count: 0, rows: [], capped: false };
    const rows = watchedItemsSchema.safeParse(await response.json().catch(() => null));
    return {
      count: Number(response.headers.get('x-pagination-page-count')) || 1,
      rows: rows.success ? rows.data : [],
      capped: visitorDepth(response.headers) !== null,
    };
  };

  const first = await page(1);
  const rest = await Promise.all(
    Array.from({ length: Math.min(first.count, (full ? FULL_MAX_ITEMS : MAX_ITEMS) / limit) - 1 }, (_, i) =>
      page(i + 2),
    ),
  );
  return { rows: [first, ...rest].flatMap(({ rows }) => rows), capped: first.capped };
}

/**
 * The whole watched shows and movies lists, for the profile's boxes and its Most Watched All Time ranks. The worker
 * only orders them by last watched, so every page is read: the profile's slowest read. `capped` when the API sent
 * someone else's newest items only, read without a token.
 */
export async function fetchWatchedLists(params: Params) {
  const [shows, movies] = await Promise.all([readWatched(params, 'shows'), readWatched(params, 'movies')]);
  return { shows: shows.rows, movies: movies.rows, capped: shows.capped || movies.capped };
}
