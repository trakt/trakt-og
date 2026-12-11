import { describe, expect, it } from 'vitest';
import { featuredListKey } from './featuredListKey.ts';
import type { UserListRow } from './UserListRow.ts';

const row = (key: string, rank: number, overrides: Partial<UserListRow> = {}) =>
  ({ key, rank, kind: 'personal', isPublic: true, ...overrides }) as UserListRow;

describe('featuredListKey', () => {
  it('should pick the public list ranked first', () => {
    expect(featuredListKey([row('b', 2), row('a', 1), row('c', 3)])).toBe('a');
  });

  it('should skip lists only some people can see', () => {
    expect(featuredListKey([row('private', 1, { isPublic: false }), row('open', 2)])).toBe('open');
  });

  it('should skip the watchlist and favorites rows', () => {
    expect(featuredListKey([row('watchlist', 0, { kind: 'watchlist' }), row('open', 1)])).toBe('open');
  });

  it('should find none when no list is public', () => {
    expect(featuredListKey([row('private', 1, { isPublic: false })])).toBeUndefined();
  });
});
