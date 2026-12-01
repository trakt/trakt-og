import { describe, expect, it } from 'vitest';
import { imageUrl } from './imageUrl.ts';

const POSTER = 'media.trakt.tv/shows/139960/medium/poster.webp';

describe('imageUrl', () => {
  it('should swap the size segment and add https', () => {
    expect(imageUrl(POSTER, 'thumb')).toBe('https://media.trakt.tv/shows/139960/thumb/poster.webp');
    expect(imageUrl(POSTER, 'full')).toBe('https://media.trakt.tv/shows/139960/full/poster.webp');
  });

  it('should keep the medium path as is', () => {
    expect(imageUrl(POSTER, 'medium')).toBe(`https://${POSTER}`);
  });

  it('should upgrade http and keep https', () => {
    expect(imageUrl(`http://${POSTER}`, 'medium')).toBe(`https://${POSTER}`);
    expect(imageUrl(`https://${POSTER}`, 'full')).toBe(imageUrl(POSTER, 'full'));
  });

  it('should only swap the segment right before the file name', () => {
    expect(imageUrl('media.trakt.tv/thumb/1/medium/poster.webp', 'full')).toBe(
      'https://media.trakt.tv/thumb/1/full/poster.webp',
    );
  });

  it('should be undefined without a path', () => {
    expect(imageUrl(undefined, 'thumb')).toBeUndefined();
    expect(imageUrl(null, 'thumb')).toBeUndefined();
    expect(imageUrl('  ', 'thumb')).toBeUndefined();
  });
});
