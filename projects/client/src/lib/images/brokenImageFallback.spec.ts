import { describe, expect, it } from 'vitest';
import { PLACEHOLDER_AVATAR } from '#lib/users/placeholderAvatar.ts';
import { brokenImageFallback } from './brokenImageFallback.ts';

describe('brokenImageFallback', () => {
  it('should give an avatar the placeholder avatar', () => {
    expect(brokenImageFallback('https://media.trakt.tv/users/1/avatar.webp?v=1')).toBe(PLACEHOLDER_AVATAR);
  });

  it('should give a poster the poster placeholder', () => {
    expect(brokenImageFallback('https://media.trakt.tv/movies/1095879/thumb/poster.webp')).toContain('poster');
  });

  it('should give fanart and screenshots the fanart placeholder', () => {
    expect(brokenImageFallback('https://media.trakt.tv/episodes/11002003/thumb/screenshot.webp')).toContain('fanart');
    expect(brokenImageFallback('https://media.trakt.tv/movies/851678/thumb/fanart.webp')).toContain('fanart');
    expect(brokenImageFallback('https://media.trakt.tv/movies/851678/thumb/poster.webp')).toContain('poster');
    expect(brokenImageFallback('https://media.trakt.tv/shows/1390/medium/thumb.webp')).toContain('fanart');
  });

  it('should give a headshot the person placeholder', () => {
    expect(brokenImageFallback('https://media.trakt.tv/people/1/thumb/headshot.webp')).toContain('person');
    expect(brokenImageFallback('https://media.trakt.tv/portraits/show-1388-17419/thumb/portrait.webp')).toContain(
      'person',
    );
  });

  it("should hide a logo, from the image host or through og's logo route", () => {
    expect(brokenImageFallback('https://media.trakt.tv/movies/1381607/medium/logo.webp')).toBeNull();
    expect(brokenImageFallback('https://og.trakt.tv/api/logo/movies/1381607/medium/logo.webp')).toBeNull();
  });

  it('should leave placeholders and other hosts alone', () => {
    expect(brokenImageFallback(PLACEHOLDER_AVATAR)).toBeUndefined();
    expect(brokenImageFallback('https://image.tmdb.org/t/p/w500/posters/a.jpg')).toBeUndefined();
    expect(brokenImageFallback('not a url')).toBeUndefined();
  });
});
