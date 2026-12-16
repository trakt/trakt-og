import { canonicalSortBy, findListSort, isPickSort } from './listItemSorts.ts';
import type { ListQuery, SortHow } from './ListQuery.ts';

export type ListSort = { readonly by: string; readonly how: SortHow };

type ResolveListSortParams = {
  query: Pick<ListQuery, 'sortBy' | 'sortHow'>;
  /** The list's own default sort. */
  fallback: ListSort;
  /** A VIP's own watchlist, the only list Trakt orders by the picks. */
  picks?: boolean;
};

/**
 * The sort a list page shows: the URL's, else the list's default. A sort the menu doesn't know is Rank, and so is a
 * pick anywhere Trakt doesn't order by it.
 */
export function resolveListSort({ query, fallback, picks = false }: ResolveListSortParams): ListSort {
  const how = query.sortHow ?? fallback.how;
  const sort = findListSort(canonicalSortBy(query.sortBy ?? fallback.by));
  if (!sort || (!picks && isPickSort(sort.by))) return { by: 'rank', how };
  return { by: sort.by, how };
}
