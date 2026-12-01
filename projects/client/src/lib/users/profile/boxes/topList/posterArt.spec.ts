import { describe, expect, it } from 'vitest';
import { posterArt } from './posterArt.ts';

describe('posterArt', () => {
  it('should build the poster or fanart of the movie or show a list poster belongs to', () => {
    expect(posterArt('media.trakt.tv/movies/66/medium/poster.webp', 'fanart')).toBe(
      'https://media.trakt.tv/movies/66/thumb/fanart.webp',
    );
    expect(posterArt('https://media.trakt.tv/shows/1390/thumb/poster.webp', 'poster')).toBe(
      'https://media.trakt.tv/shows/1390/thumb/poster.webp',
    );
  });

  it('should have none for a path it cannot read', () => {
    expect(posterArt('media.trakt.tv/lists/1/medium/poster.webp', 'poster')).toBeUndefined();
    expect(posterArt(null, 'fanart')).toBeUndefined();
  });
});
