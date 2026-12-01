import { describe, expect, it } from 'vitest';
import { castPersonHref, readPortraitTitle, writePortraitTitle } from './portraitTitleParams.ts';

const read = (search: string) => readPortraitTitle(new URLSearchParams(search));

describe('util: portraitTitleParams', () => {
  it('should round-trip a movie, a show and a season, specials included', () => {
    for (const title of [
      { media: 'movie', id: 120 },
      { media: 'show', id: 1388 },
      { media: 'show', id: 1388, season: 2 },
      { media: 'show', id: 1388, season: 0 },
    ] as const) {
      const params = new URLSearchParams();
      writePortraitTitle(params, title);

      expect(readPortraitTitle(params)).toEqual(title);
    }
  });

  it('should read nothing from missing, mixed or malformed params', () => {
    for (const search of ['', '?season=2', '?movie=120&show=1388', '?show=abc', '?show=1388&season=', '?movie=']) {
      expect(read(search)).toBeNull();
    }
  });

  it("should carry the cast list's title on a person link", () => {
    expect(castPersonHref('bryan-cranston', { media: 'show', id: 1388, season: 2 })).toBe(
      '/people/bryan-cranston?show=1388&season=2',
    );
    expect(castPersonHref('al-pacino', { media: 'movie', id: 120 })).toBe('/people/al-pacino?movie=120');
    expect(castPersonHref('bryan-cranston')).toBe('/people/bryan-cranston');
  });
});
