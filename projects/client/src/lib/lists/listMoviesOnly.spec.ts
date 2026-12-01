import { describe, expect, it } from 'vitest';
import { listMoviesOnly, posterItemType } from './listMoviesOnly.ts';

describe('posterItemType', () => {
  it('should read the type from the poster folder', () => {
    expect(posterItemType('media.trakt.tv/shows/1388/medium/poster.webp')).toBe('show');
    expect(posterItemType('media.trakt.tv/movies/120/medium/poster.webp')).toBe('movie');
    expect(posterItemType('media.trakt.tv/seasons/3001/medium/poster.webp')).toBe('season');
  });

  it('should leave an unknown path untyped', () => {
    expect(posterItemType('media.trakt.tv/lists/1/medium/poster.webp')).toBeUndefined();
  });
});

describe('listMoviesOnly', () => {
  it('should know a list is movies only once its first items cover it', () => {
    expect(listMoviesOnly(3, ['movie', 'movie', 'season'])).toBe(true);
  });

  it('should send a list with a show, an empty list or one with no movies to show progress', () => {
    expect(listMoviesOnly(2, ['movie', 'show'])).toBe(false);
    expect(listMoviesOnly(0, [])).toBe(false);
    expect(listMoviesOnly(1, ['episode'])).toBe(false);
  });

  it('should not guess while some items are unseen or untyped', () => {
    expect(listMoviesOnly(38, ['movie', 'movie', 'movie', 'movie', 'movie'])).toBe(false);
    expect(listMoviesOnly(2, ['movie', undefined])).toBe(false);
  });
});
