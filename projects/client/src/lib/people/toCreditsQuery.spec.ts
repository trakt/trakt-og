import { describe, expect, it } from 'vitest';
import { toCreditsQuery } from './toCreditsQuery.ts';
import { toCreditsSearch } from './toCreditsSearch.ts';

const parse = (search: string) => toCreditsQuery(new URLSearchParams(search));

describe('toCreditsQuery', () => {
  it('should default to released, both types and no terms', () => {
    expect(parse('')).toEqual({
      fade: [],
      hide: [],
      sort: 'released',
      reversed: false,
      terms: '',
      movies: true,
      shows: true,
      portrait: null,
    });
  });

  it("should read OG's desc as the flipped arrow", () => {
    expect(parse('?sort=title,desc')).toMatchObject({ sort: 'title', reversed: true });
    expect(parse('?sort=title,asc')).toMatchObject({ sort: 'title', reversed: false });
  });

  it('should ignore an unknown sort', () => {
    expect(parse('?sort=rank,asc').sort).toBe('released');
  });

  it('should read an old Popularity link as Votes, which sorts the same way', () => {
    expect(parse('?sort=popularity,asc').sort).toBe('votes');
  });

  it('should read the displayed types and the terms', () => {
    expect(parse('?display=movie&terms=walter')).toMatchObject({ movies: true, shows: false, terms: 'walter' });
  });
});

describe('toCreditsSearch', () => {
  it('should leave the defaults out', () => {
    expect(toCreditsSearch(parse(''))).toBe('');
  });

  it('should round-trip a filtered view', () => {
    const search = '?sort=votes,desc&display=show&terms=walter+white';

    expect(toCreditsSearch(parse(search))).toBe(search);
  });

  it('should round-trip fade and hide, including person-specific filters', () => {
    const search = '?fade=watching,noreleasedate,self&hide=unreleased,self';
    expect(toCreditsSearch(parse(search))).toBe(search);
    expect(parse('?fade=bogus,released&hide=bogus,unrated')).toMatchObject({ fade: ['released'], hide: ['unrated'] });
  });

  it("should keep the cast list's portrait behind the filters, and drop a malformed one", () => {
    const search = '?terms=walter&show=1388&season=2';
    expect(toCreditsSearch(parse(search))).toBe(search);
    expect(toCreditsSearch(parse('?show=1388&season=x'))).toBe('');
  });

  it('should show both types for a link that names neither', () => {
    expect(parse('?display=')).toMatchObject({ movies: true, shows: true });
    expect(parse('?display=person')).toMatchObject({ movies: true, shows: true });
  });
});
