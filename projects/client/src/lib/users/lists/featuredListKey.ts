import type { UserListRow } from './UserListRow.ts';

/** The owner's top public list, which their profile features. Undefined when no list is public. */
export const featuredListKey = (rows: readonly UserListRow[]) =>
  rows
    .filter((row) => row.kind === 'personal' && row.isPublic)
    .toSorted((a, b) => a.rank - b.rank)
    .at(0)?.key;
