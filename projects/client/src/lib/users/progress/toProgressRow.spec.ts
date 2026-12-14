import { describe, expect, it } from 'vitest';
import { progressFixture } from './progressFixture.ts';
import { progressItemFixture } from './progressItemFixture.ts';
import type { ProgressItem } from './ProgressItem.ts';
import { toProgressRow } from './toProgressRow.ts';

const datePreferences = { order: 'mdy', hour24: false, timeZone: 'America/Los_Angeles', weekStartDay: 0 } as const;
const now = new Date('2026-09-30T20:00:00.000Z');
const byTitle = (items: readonly ProgressItem[], title: string) => {
  const item = items.find(({ show }) => show.title === title);
  if (!item) throw new Error(`no fixture for ${title}`);
  return item;
};
const row = (items: readonly ProgressItem[], title: string) =>
  toProgressRow({ item: byTitle(items, title), datePreferences, now });
const expanded = (title: string) => row(progressFixture.watched(true), title);
const collapsed = (title: string) => row(progressFixture.watched(false), title);

describe('toProgressRow', () => {
  describe('for a collapsed row', () => {
    it('should map the counts with estimated times and the last watched date', () => {
      expect(collapsed('Breaking Bad')).toMatchObject({
        id: 1388,
        title: 'Breaking Bad',
        year: 2008,
        status: 'Ended',
        rating: 8.4,
        href: '/shows/breaking-bad',
        percent: 55,
        aired: 20,
        completed: 11,
        left: 9,
        plays: 13,
        watchedTime: '~10h 11m',
        leftTime: '~7h 3m',
        last: { relative: 'a month ago', date: 'Sep 3, 2026 1:04 PM' },
        seasons: undefined,
        upNext: undefined,
      });
      expect(collapsed('Breaking Bad').last).not.toHaveProperty('number');
    });

    it('should fill the ticks from the left', () => {
      expect(collapsed('Breaking Bad').ticks).toEqual([
        { done: true, count: 11 },
        { done: false, count: 9 },
      ]);
    });
  });

  describe('for an expanded row', () => {
    it('should map the exact times and the last watched episode', () => {
      expect(expanded('Breaking Bad')).toMatchObject({
        watchedTime: '10h 11m',
        leftTime: '7h 3m',
        last: {
          number: '2x04',
          title: '"Episode 4"',
          href: '/shows/breaking-bad/seasons/2/episodes/4',
          relative: 'a month ago',
          date: 'Sep 3, 2026 1:04 PM',
        },
      });
    });

    it('should line up each season, announced episodes included', () => {
      const { seasons } = expanded('Severance');

      expect(
        seasons?.map(({ name, href, percent, count, announced }) => [name, href, percent, count, announced]),
      ).toEqual([
        ['Season 1', '/shows/severance/seasons/1', 100, '9 / 9', undefined],
        ['Season 2', '/shows/severance/seasons/2', 100, '10 / 10', undefined],
        ['Season 3', '/shows/severance/seasons/3', 0, '0 / 0', 3],
      ]);
      expect(seasons?.at(2)?.squares.at(0)).toMatchObject({
        code: '3x01',
        href: '/shows/severance/seasons/3/episodes/1',
        state: 'not-aired',
      });
    });

    it('should card the next episode with its episode type, air date and rating', () => {
      expect(expanded('Game of Thrones').upNext).toMatchObject({
        number: '3x01',
        title: 'Episode 1',
        href: '/shows/game-of-thrones/seasons/3/episodes/1',
        image: `https://media.trakt.tv/episodes/139061/medium/screenshot.webp#fallback=${encodeURIComponent('https://media.trakt.tv/shows/1390/medium/fanart.webp')}`,
        tags: [{ text: 'Season Premiere', kind: 'season-premiere' }, { text: 'Sep 4, 2026 1:01 PM' }],
        rating: 8.1,
        released: true,
        target: {
          type: 'episode',
          id: 139061,
          title: 'Game of Thrones 3x01',
          season: { show: 1390, number: 3, episode: 1 },
          runtime: 55,
        },
      });
    });

    it('should leave the air date off a next episode without one', () => {
      const next = { id: 501, season: 2, number: 3 };

      expect(toProgressRow({ item: progressItemFixture(7, { next }), datePreferences, now }).upNext?.tags).toEqual([]);
    });

    it('should open the next episode to watches from a day before it streams or airs', () => {
      const next = { id: 501, season: 2, number: 1, firstAired: '2026-10-05T01:00:00.000Z' };
      const released = (episode: typeof next & { releasedAt?: string }) =>
        toProgressRow({ item: progressItemFixture(7, { next: episode }), datePreferences, now }).upNext?.released;

      expect(released(next)).toBe(false);
      expect(released({ ...next, releasedAt: '2026-09-30T14:00:00.000Z' })).toBe(true);
      expect(released({ ...next, releasedAt: '2026-10-01T19:00:00.000Z' })).toBe(true);
      expect(released({ ...next, releasedAt: '2026-10-01T21:00:00.000Z' })).toBe(false);
    });

    it('should mark unwatched episodes in your library', () => {
      const squares = expanded('Breaking Bad').seasons?.at(1)?.squares ?? [];
      expect(squares.map(({ collected }) => collected)).toEqual([
        false,
        false,
        false,
        false,
        true,
        true,
        true,
        true,
        false,
        false,
        false,
        false,
        false,
      ]);
    });

    it('should leave the card out once every aired episode is watched', () => {
      expect(expanded('The Wire').upNext).toBeUndefined();
      expect(expanded('Severance').upNext).toBeUndefined();
    });

    it('should list hidden seasons apart and leave them out of the show', () => {
      const soap = toProgressRow({ item: progressFixture.soap(new Set([7, 8])), datePreferences, now });

      expect(soap).toMatchObject({ aired: 72, completed: 27, hidden: { count: 2, names: 'Seasons 7 to 8' } });
      expect(soap.seasons?.map(({ name }) => name)).toEqual([
        'Season 1',
        'Season 2',
        'Season 3',
        'Season 4',
        'Season 5',
        'Season 6',
      ]);
      expect(soap.hiddenSeasons).toMatchObject([
        { name: 'Season 7', count: '0 / 12', href: '/shows/the-bold-and-the-beautiful/seasons/7' },
        { name: 'Season 8', count: '0 / 12' },
      ]);
    });
  });

  it('should mark a rewatch with its start date', () => {
    expect(collapsed('Game of Thrones').rewatchingSince).toBe('Jul 2, 2026');
  });

  it('should say when you dropped the show, only on the Dropped tab', () => {
    // In the viewer's time zone, like OG's `allow_conversion`.
    expect(row(progressFixture.dropped(false), 'Severance').droppedOn).toBe('Apr 17, 2025');
    expect(collapsed('Severance').droppedOn).toBeUndefined();
  });

  it('should read an unknown date as such', () => {
    const item = progressItemFixture(1, { lastAt: '1970-01-01T00:00:00.000Z' });
    expect(toProgressRow({ item, datePreferences, now }).last).toEqual({
      relative: undefined,
      date: 'Unknown date',
    });
  });
});
