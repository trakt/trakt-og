import { describe, expect, it } from 'vitest';
import type { OverlaySlices } from '../overlay/OverlaySlices.ts';
import { hiddenInProgress } from './hiddenInProgress.ts';

const watched = (...episodesBySeason: number[]) =>
  new Map(
    episodesBySeason.map((count, season) => [
      season,
      new Map(Array.from({ length: count }, (_, episode) => [episode + 1, ['2026-01-01T00:00:00.000Z']])),
    ]),
  );

const none = { shows: new Set<number>(), seasons: new Map(), aired: new Map() };

const slices = (overrides: Partial<Parameters<typeof hiddenInProgress>[0]> = {}) => ({
  progressHidden: {
    watched: {
      shows: new Set([1, 2, 3, 4, 5]),
      seasons: new Map(),
      aired: new Map([
        [1, 10],
        [2, 10],
        [3, 10],
        [4, 10],
      ]),
    },
    collected: none,
  },
  watchedShows: new Map([
    [1, watched(0, 4)],
    [2, watched(3, 10)],
    [3, watched(0, 4)],
    [4, watched(0, 10)],
    [5, watched(0, 2)],
  ]) as OverlaySlices['watchedShows'],
  dropped: new Set([3]),
  rewatching: new Set([4]),
  ...overrides,
});

describe('hiddenInProgress', () => {
  it('should count the hidden shows the stats call in progress: started, not dropped, unfinished or rewatching', () => {
    expect(hiddenInProgress(slices())).toBe(3);
  });

  it('should leave out hidden shows never started', () => {
    expect(hiddenInProgress(slices({ watchedShows: new Map() }))).toBe(0);
  });

  it('should leave out the specials when it checks for every aired episode', () => {
    const { progressHidden } = slices();
    const specialsOnly = { ...progressHidden, watched: { ...progressHidden.watched, shows: new Set([2]) } };
    expect(hiddenInProgress(slices({ progressHidden: specialsOnly }))).toBe(0);
    expect(
      hiddenInProgress(slices({ progressHidden: specialsOnly, watchedShows: new Map([[2, watched(9, 9)]]) })),
    ).toBe(1);
  });
});
