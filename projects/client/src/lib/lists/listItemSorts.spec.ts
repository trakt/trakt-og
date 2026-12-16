import { describe, expect, it } from 'vitest';
import { canonicalSortBy, hasSortDirection, listSortHow, listSortLabel, reverseHow } from './listItemSorts.ts';

describe('listSortHow', () => {
  it('should start dates, scores and votes newest or highest first', () => {
    expect(['added', 'released', 'watched', 'collected', 'percentage', 'votes', 'my_rating'].map(listSortHow)).toEqual([
      'desc',
      'desc',
      'desc',
      'desc',
      'desc',
      'desc',
      'desc',
    ]);
  });

  it('should start Rank, Title, Runtime and Random first to last', () => {
    expect(['rank', 'title', 'runtime', 'random'].map(listSortHow)).toEqual(['asc', 'asc', 'asc', 'asc']);
  });

  it('should start an unknown sort ascending', () => {
    expect(listSortHow('nope')).toBe('asc');
  });
});

describe('reverseHow', () => {
  it("should flip away from the sort's own direction", () => {
    expect([reverseHow('added', false), reverseHow('added', true)]).toEqual(['desc', 'asc']);
    expect([reverseHow('title', false), reverseHow('title', true)]).toEqual(['asc', 'desc']);
  });
});

describe('canonicalSortBy', () => {
  it('should read OG’s Popularity as Trakt Votes, which sorts the same way', () => {
    expect(canonicalSortBy('popularity')).toBe('votes');
    expect(canonicalSortBy('imdb_votes')).toBe('imdb_votes');
  });
});

describe('listSortLabel', () => {
  it('should name every sort, the picks too, and put an unknown one’s key in words', () => {
    expect(listSortLabel('imdb_rating')).toBe('IMDB Rating');
    expect(listSortLabel('cleanup')).toBe('Clean Up');
    expect(listSortLabel('most_loved')).toBe('Most Loved');
  });
});

describe('hasSortDirection', () => {
  it('should turn the direction off for Random and the picks, which have one order', () => {
    expect(['rank', 'random', 'for_you', 'cleanup'].map(hasSortDirection)).toEqual([true, false, false, false]);
  });
});
