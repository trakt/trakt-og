import { z } from 'zod/v4';
import { isApiUnavailable } from '../../api/isApiUnavailable.ts';
import { rawApiFetch } from '../../api/rawApiFetch.ts';
import type { ListTarget } from './ListTarget.ts';
import type { PickerList } from './PickerList.ts';
import { loadListCatalog } from './loadListCatalog.ts';

// Built-in rows (watchlist, favorites) can come without a list id.
const membershipSchema = z.array(z.object({ ids: z.object({ trakt: z.number().nullish() }), type: z.string() }));

/** The item's lists from v2's `/listed`, a page at a time. */
async function listedMembership(fetch: typeof globalThis.fetch, target: ListTarget) {
  const ids = new Set<number>();
  let watchlisted = false;
  let page = 1;
  let pages: number;
  do {
    const response = await rawApiFetch({
      fetch,
      path: `/${target.type}s/${target.id}/listed?limit=100&page=${page}`,
    });
    if (!response.ok) throw new Error('List membership unavailable');
    membershipSchema.parse(await response.json()).forEach((row) => {
      if (row.type === 'watchlist') watchlisted = true;
      else if (row.type === 'personal' && row.ids.trakt) ids.add(row.ids.trakt);
    });
    pages = Number(response.headers.get('X-Pagination-Page-Count') ?? 1);
    page += 1;
  } while (page <= pages);
  return { ids, watchlisted };
}

/**
 * Which of the viewer's lists hold this item. Seasons and episodes read list ids only: their watchlist state comes
 * from the overlay the page already loaded, so `watchlisted` is left out. Their v3 read is Official-only, so other
 * client IDs page v2's `/listed` instead.
 */
async function membership(fetch: typeof globalThis.fetch, target: ListTarget) {
  if (target.type !== 'season' && target.type !== 'episode') return listedMembership(fetch, target);

  const response = await rawApiFetch({ fetch, path: `/v3/${target.type}s/${target.id}/me/lists` });
  if (isApiUnavailable(response)) return { ...(await listedMembership(fetch, target)), watchlisted: undefined };
  if (!response.ok) throw new Error('List membership unavailable');
  return { ids: new Set(z.array(z.number()).parse(await response.json())), watchlisted: undefined };
}

type KnownMembership = { ids: ReadonlySet<number>; watchlisted?: boolean };

/**
 * Fresh own and collaborative lists, and this item's membership, when the picker opens. Membership the overlay already
 * holds skips its own reads.
 */
export async function loadPickerLists({
  fetch,
  target,
  known,
  catalog = loadListCatalog(fetch),
}: {
  fetch: typeof globalThis.fetch;
  target: ListTarget;
  known?: KnownMembership;
  /** The viewer's lists, when a read is already under way. */
  catalog?: Promise<readonly PickerList[]>;
}) {
  const [lists, selected] = await Promise.all([catalog, known ?? membership(fetch, target)]);
  return {
    lists: lists.map((list) => ({ ...list, selected: selected.ids.has(list.id) })),
    watchlisted: selected.watchlisted,
  };
}
