import { describe, expect, it } from 'vitest';
import { filterProgress, keepOnScreen } from './filterProgress.ts';
import { progressItemFixture } from './progressItemFixture.ts';

const done = progressItemFixture(1, { completed: 10, show: { title: 'Breaking Bad', status: 'ended' } });
const airing = progressItemFixture(2, { show: { title: 'Severance', status: 'returning series' } });
const rewatch = progressItemFixture(3, { resetAt: '2026-01-01', show: { title: 'The Wire', status: 'canceled' } });
const caughtUp = progressItemFixture(4, {
  latestWatched: true,
  show: { title: 'WWE Raw', status: 'returning series' },
});
const items = [done, airing, rewatch];
const ids = (filtered: readonly { show: { id: number } }[]) => filtered.map(({ show }) => show.id);

describe('filterProgress', () => {
  it('should apply each HIDE toggle', () => {
    expect(ids(filterProgress(items, { hide: ['completed'] }))).toEqual([2, 3]);
    expect(ids(filterProgress(items, { hide: ['not-completed'] }))).toEqual([1]);
    expect(ids(filterProgress(items, { hide: ['ended'] }))).toEqual([2]);
    expect(ids(filterProgress(items, { hide: ['airing'] }))).toEqual([1, 3]);
    expect(ids(filterProgress(items, { hide: ['rewatching'] }))).toEqual([1, 2]);
  });

  it('should hide shows with the newest episode watched, and completed ones, with Latest Episode Watched', () => {
    expect(ids(filterProgress([...items, caughtUp], { hide: ['latest-watched'] }))).toEqual([2, 3]);
    expect(ids(filterProgress([...items, caughtUp], { hide: ['completed'] }))).toEqual([2, 3, 4]);
  });

  it('should keep shows already on screen past the HIDE toggles, but not the search', () => {
    const onScreen = keepOnScreen([done, caughtUp], ['completed']);
    expect(ids(filterProgress([...items, caughtUp], { hide: ['completed'], onScreen }))).toEqual([1, 2, 3, 4]);
    expect(ids(filterProgress([...items, caughtUp], { hide: ['latest-watched'], onScreen }))).toEqual([1, 2, 3, 4]);
    expect(ids(filterProgress(items, { hide: ['completed'], terms: 'wire', onScreen }))).toEqual([3]);
  });

  it('should not keep a show on screen past a HIDE toggle once its exact counts show it was already completed', () => {
    const guessed = progressItemFixture(5, { aired: 12, completed: 9 });
    const exact = { ...guessed, aired: 9, exact: true };
    const onScreen = keepOnScreen([guessed], ['completed']);
    expect(ids(filterProgress([exact], { hide: ['completed'], onScreen }))).toEqual([]);
  });

  it('should keep a show completed on screen past a HIDE toggle once its exact counts load', () => {
    const watched = progressItemFixture(5, { completed: 10 });
    const exact = { ...watched, exact: true };
    const onScreen = keepOnScreen([watched], ['completed']);
    expect(ids(filterProgress([exact], { hide: ['completed'], onScreen }))).toEqual([5]);
  });

  describe('for a show the endpoint files as unfinished', () => {
    // A season aired out of order: the endpoint's aired count stops at the episode that aired last.
    const outOfOrder = progressItemFixture(6, { aired: 11, completed: 11, latestWatched: false });

    it('should not count its guessed counts as completed', () => {
      expect(ids(filterProgress([outOfOrder], { hide: ['completed'] }))).toEqual([6]);
      expect(ids(filterProgress([outOfOrder], { hide: ['latest-watched'] }))).toEqual([6]);
      expect(ids(filterProgress([outOfOrder], { hide: ['not-completed'] }))).toEqual([]);
    });

    it('should count it as completed once its exact counts say so', () => {
      const exact = { ...outOfOrder, exact: true };
      expect(ids(filterProgress([exact], { hide: ['completed'] }))).toEqual([]);
      expect(ids(filterProgress([exact], { hide: ['not-completed'] }))).toEqual([6]);
    });
  });

  it('should drop shows with no plays only while Include Watchlisted is off', () => {
    const unstarted = progressItemFixture(4, { completed: 0, plays: 0, minutesWatched: 0 });
    expect(ids(filterProgress([...items, unstarted], { hide: [], hideUnstarted: true }))).toEqual([1, 2, 3]);
    expect(ids(filterProgress([...items, unstarted], { hide: [] }))).toEqual([1, 2, 3, 4]);
  });

  it('should match the title search anywhere in the title, ignoring case', () => {
    expect(ids(filterProgress(items, { hide: [], terms: ' bad ' }))).toEqual([1]);
  });

  it('should keep only listed shows with a list filter', () => {
    expect(ids(filterProgress(items, { hide: [], listed: new Set([2, 3]) }))).toEqual([2, 3]);
  });

  it('should keep only the shows a `?show=` names', () => {
    expect(ids(filterProgress(items, { hide: [], shows: new Set([3]) }))).toEqual([3]);
  });
});
