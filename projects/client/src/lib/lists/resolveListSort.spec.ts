import { describe, expect, it } from 'vitest';
import { resolveListSort } from './resolveListSort.ts';

const fallback = { by: 'added', how: 'desc' } as const;

describe('resolveListSort', () => {
  it('should use the list default when the URL has none', () => {
    expect(resolveListSort({ query: {}, fallback })).toEqual(fallback);
  });

  it('should take the URL sort and direction over the default', () => {
    expect(resolveListSort({ query: { sortBy: 'title', sortHow: 'asc' }, fallback })).toEqual({
      by: 'title',
      how: 'asc',
    });
    expect(resolveListSort({ query: { sortHow: 'asc' }, fallback })).toEqual({ by: 'added', how: 'asc' });
  });

  it('should take a site rating sort from the URL', () => {
    expect(resolveListSort({ query: { sortBy: 'imdb_rating' }, fallback })).toEqual({ by: 'imdb_rating', how: 'desc' });
  });

  it('should use rank for a default sort the menu does not know', () => {
    expect(resolveListSort({ query: {}, fallback: { by: 'mystery', how: 'asc' } })).toEqual({
      by: 'rank',
      how: 'asc',
    });
  });

  it('should take a pick only where Trakt orders by it, a VIP’s own watchlist', () => {
    const saved = { by: 'cleanup', how: 'desc' } as const;
    expect(resolveListSort({ query: {}, fallback: saved, picks: true })).toEqual(saved);
    expect(resolveListSort({ query: {}, fallback: saved })).toEqual({ by: 'rank', how: 'desc' });
    expect(resolveListSort({ query: { sortBy: 'for_you' }, fallback, picks: false })).toEqual({
      by: 'rank',
      how: 'desc',
    });
  });
});
