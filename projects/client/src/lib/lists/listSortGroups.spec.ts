import { describe, expect, it } from 'vitest';
import {
  dividesListSort,
  groupListCards,
  type ListSortGroup,
  type ListSortViewer,
  playBands,
} from './listSortGroups.ts';
import type { ListItemCard } from './toListItemCard.ts';

type Card = Pick<ListItemCard, 'key' | 'title' | 'rating' | 'sortFacts'> & { viewer?: ListSortViewer };

const card = (key: number, fields: Partial<Card> & { facts?: Partial<ListItemCard['sortFacts']> } = {}): Card => ({
  key,
  title: `Movie ${key}`,
  ...fields,
  sortFacts: { title: fields.title ?? `Movie ${key}`, listedAt: '2026-11-11T22:31:00.000Z', ...fields.facts },
});

// The divider's name with its bold parts in **stars**.
const label = ({ name }: ListSortGroup) => name.map(({ text, bold }) => (bold ? `**${text}**` : text)).join('');

const groups = (by: string, cards: readonly Card[], timeZone = 'America/Los_Angeles') =>
  groupListCards({ by, cards, viewerOf: (item) => item.viewer ?? {}, timeZone })?.map(({ group, cards: run }) => ({
    ...group,
    label: label(group),
    keys: run.map(({ key }) => key),
  }));

const labels = (by: string, cards: readonly Card[]) => groups(by, cards)?.map((group) => group.label);

describe('util: groupListCards', () => {
  it('should leave sorts without dividers ungrouped', () => {
    expect(groupListCards({ by: 'rank', cards: [card(1)], viewerOf: () => ({}), timeZone: 'UTC' })).toBeUndefined();
    expect(dividesListSort('rank')).toBe(false);
    expect(dividesListSort('imdb_rating')).toBe(false);
    expect(dividesListSort('plays')).toBe(true);
    expect(dividesListSort('title')).toBe(true);
  });

  describe('by title', () => {
    it('should group by first letter, skipping a leading article', () => {
      const cards = [card(1, { title: 'Alien' }), card(2, { title: 'The Abyss' }), card(3, { title: 'Brick' })];
      expect(groups('title', cards)?.map(({ key, label: name, mark, keys }) => ({ key, name, mark, keys }))).toEqual([
        { key: 'A', name: '**A**', mark: 'letter', keys: [1, 2] },
        { key: 'B', name: '**B**', mark: 'letter', keys: [3] },
      ]);
    });

    it('should put numbers and symbols under # and accents under their letter', () => {
      const cards = [card(1, { title: '28 Years Later' }), card(2, { title: 'Élite' })];
      expect(labels('title', cards)).toEqual(['**#**', '**E**']);
    });

    it('should group a season or episode by its show', () => {
      const cards = [card(1, { title: 'Season 2', facts: { title: 'Severance' } })];
      expect(labels('title', cards)).toEqual(['**S**']);
    });
  });

  describe('by date', () => {
    it('should group the added date by month in the viewer zone, the year in bold', () => {
      const cards = [card(1, { facts: { listedAt: '2026-12-01T05:00:00.000Z' } }), card(2)];
      expect(groups('added', cards)?.map(({ key, label: name, mark, keys }) => ({ key, name, mark, keys }))).toEqual([
        { key: '2026-November', name: 'November **2026**', mark: 'added', keys: [1, 2] },
      ]);
    });

    it('should group the release by year, with a TBA group', () => {
      const cards = [
        card(1, { facts: { released: { at: '2027-01-01', dateOnly: true } } }),
        card(2, { facts: { released: { at: '2027-01-01T02:00:00.000Z', dateOnly: false } } }),
        card(3),
      ];
      expect(groups('released', cards)?.map(({ label: name, keys }) => [name, keys])).toEqual([
        ['**2027**', [1]],
        ['**2026**', [2]],
        ['**TBA**', [3]],
      ]);
    });

    it('should group the viewer dates, with a group for none', () => {
      const cards = [
        card(1, { viewer: { watchedAt: '2026-10-31T20:00:00.000Z' } }),
        card(2, { viewer: { watchedAt: '1970-01-01T00:00:00.000Z' } }),
        card(3),
      ];
      expect(labels('watched', cards)).toEqual(['October **2026**', '**Unknown Date**', '**Not Watched**']);
      expect(labels('collected', [card(1)])).toEqual(['**Not in Library**']);
    });
  });

  describe('by runtime', () => {
    it('should group into half-hour bands, unknown where the sort puts it', () => {
      const cards = [undefined, 28, 30, 99, 150, 600].map((runtime, key) => card(key, { facts: { runtime } }));
      expect(labels('runtime', cards)).toEqual([
        '**Unknown**',
        'Under **30m**',
        '**30m** – **1h**',
        '**1h 30m** – **2h**',
        'Over **2h 30m**',
      ]);
    });
  });

  describe('by rating', () => {
    it('should band the Trakt percentage by ten, each heart in its rating color', () => {
      const cards = [card(1, { rating: 9.5 }), card(2, { rating: 7.86 }), card(3, { rating: 0.2 }), card(4)];
      expect(groups('percentage', cards)?.map(({ label: name, heart, mark }) => [name, heart, mark])).toEqual([
        ['**90%** – **100%**', 10, undefined],
        ['**70%** – **79%**', 8, undefined],
        ['**0%** – **9%**', 1, undefined],
        ['**Unrated**', null, undefined],
      ]);
    });

    it('should group the viewer rating with its name', () => {
      const cards = [card(1, { viewer: { rating: 10 } }), card(2, { viewer: { rating: null } })];
      expect(groups('my_rating', cards)?.map(({ label: name, heart }) => [name, heart])).toEqual([
        ['**10** — Totally Ninja!', 10],
        ['**Unrated**', null],
      ]);
    });
  });

  describe('by plays', () => {
    it('should give each count its own group when there are few', () => {
      const cards = [3, 1, undefined].map((plays, key) => card(key, { viewer: { plays } }));
      expect(labels('plays', cards)).toEqual(['**3** plays', '**1** play', '**Not Played**']);
    });

    it('should band the counts across the whole list when there are many', () => {
      const scope = [1, 2, 3, 5, 8, 13, 21, 40].map((plays, key) => card(key, { viewer: { plays } }));
      const page = scope.slice(-2).toReversed();
      const runs = groupListCards({
        by: 'plays',
        cards: page,
        scope,
        viewerOf: (item) => item.viewer ?? {},
        timeZone: 'UTC',
      });
      expect(runs?.map(({ group }) => label(group))).toEqual(['**40** plays', '**20** – **29** plays']);
    });
  });

  describe('playBands', () => {
    it('should step evenly from the lowest count to the highest, skipping empty bands', () => {
      expect(playBands([1, 2, 3, 5, 8, 13, 21, 40, 0])).toEqual([
        { min: 1, max: 9 },
        { min: 10, max: 19 },
        { min: 20, max: 29 },
        { min: 40, max: 40 },
      ]);
    });
  });

  it('should start a new run when the sort splits a group up', () => {
    const cards = [card(1, { title: 'Alien' }), card(2, { title: 'Brick' }), card(3, { title: 'Arrival' })];
    expect(groups('title', cards)?.map(({ keys }) => keys)).toEqual([[1], [2], [3]]);
  });
});
