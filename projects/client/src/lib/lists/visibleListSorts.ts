import { type ListItemSort, listItemSorts, type ListItemType, watchlistPickSorts } from './listItemSorts.ts';

type VisibleListSortsParams = {
  /** The chosen types. Empty is All Types. */
  types: readonly ListItemType[];
  signedIn: boolean;
  /** A VIP's own watchlist: For You and Clean Up on top. */
  picks?: boolean;
};

/**
 * The sort menu the viewer sees: sorts that don't apply to any chosen type left out, and "My Data" only when
 * signed in.
 */
export function visibleListSorts({ types, signedIn, picks = false }: VisibleListSortsParams): readonly ListItemSort[] {
  return [...(picks ? watchlistPickSorts : []), ...listItemSorts]
    .filter((sort) => !sort.types || types.length === 0 || types.some((type) => sort.types?.includes(type)))
    .filter((sort) => signedIn || sort.group !== 'mine');
}
