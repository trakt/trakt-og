import { describe, expect, it } from 'vitest';
import { watchLock } from './watchLock.ts';

describe('watchLock', () => {
  it('should lock anything not released yet', () => {
    expect(watchLock({ type: 'movie', released: false }, false)).toBe('Not released yet');
    expect(watchLock({ type: 'episode', released: false }, false)).toBe('Not released yet');
  });

  it('should lock a show or season with no aired episodes, even once it has premiered', () => {
    expect(watchLock({ type: 'show', airedEpisodes: 0 }, false)).toBe('No episodes aired yet');
    expect(watchLock({ type: 'season', released: true, airedEpisodes: 0 }, false)).toBe('No episodes aired yet');
  });

  it('should leave released items and unknown counts open', () => {
    expect(watchLock({ type: 'movie', released: true }, false)).toBeUndefined();
    expect(watchLock({ type: 'movie' }, false)).toBeUndefined();
    expect(watchLock({ type: 'show', airedEpisodes: 10 }, false)).toBeUndefined();
    expect(watchLock({ type: 'show' }, false)).toBeUndefined();
  });

  it('should keep plays already there removable', () => {
    expect(watchLock({ type: 'movie', released: false }, true)).toBeUndefined();
    expect(watchLock({ type: 'show', airedEpisodes: 0 }, true)).toBeUndefined();
  });
});
