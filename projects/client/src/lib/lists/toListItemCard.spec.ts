import { describe, expect, it } from 'vitest';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import { type ListItemRow, listItemRowsSchema } from './listItemRowsSchema.ts';
import { toListItemCard } from './toListItemCard.ts';

const datePreferences: DatePreferences = { order: 'mdy', hour24: false, timeZone: 'UTC', weekStartDay: 0 };
const listed = { rank: 3, id: 900, listed_at: '2026-01-02T15:04:00.000Z', notes: null };
const show = {
  title: 'The Boys',
  ids: { trakt: 1, slug: 'the-boys' },
  first_aired: '2019-07-26T07:00:00.000Z',
  total_runtime: 1800,
  aired_episodes: 32,
  genres: ['drama'],
  rating: 8.4,
  votes: 25_000,
};
const movie = {
  title: 'Heat',
  ids: { trakt: 2, slug: 'heat-1995' },
  released: '1995-12-15',
  runtime: 170,
  rating: 8.19,
  votes: 1,
};
const [movieRow, seasonRow, episodeRow, personRow] = listItemRowsSchema.parse([
  { type: 'movie', movie, ...listed, notes: '  Watch it :fire:  ' },
  { type: 'season', show, season: { number: 2, title: 'Season 2', ids: { trakt: 3 }, total_runtime: 480 }, ...listed },
  {
    type: 'episode',
    show,
    episode: {
      season: 1,
      number: 1,
      title: 'The Name of the Game',
      ids: { trakt: 4 },
      episode_type: 'series_premiere',
    },
    ...listed,
  },
  { type: 'person', person: { name: 'Al Pacino', ids: { trakt: 5, slug: 'al-pacino' } }, ...listed },
]) as ListItemRow[];

const card = (row: ListItemRow | undefined, sortBy: string) => {
  if (!row) throw new Error('missing row');
  return toListItemCard(row, { sortBy, datePreferences });
};

describe('toListItemCard', () => {
  it('should map a movie with its sorted line first and trimmed notes', () => {
    expect(card(movieRow, 'released')).toMatchObject({
      key: 900,
      type: 'movie',
      id: 2,
      href: '/movies/heat-1995',
      rank: 3,
      runtime: 170,
      notes: 'Watch it :fire:',
      lines: [{ text: 'Dec 15, 1995', href: '/movies/heat-1995' }, { text: ' ' }],
    });
  });

  it('should show the Trakt rating line for the rating sorts', () => {
    expect(card(movieRow, 'percentage').lines.at(0)).toEqual({ rating: 8.19, votes: 1, href: '/movies/heat-1995' });
  });

  it('should leave out the rating of anything unreleased, on the card and in the votes line', () => {
    const [upcoming] = listItemRowsSchema.parse([
      { type: 'movie', movie: { ...movie, released: '2027-05-01' }, ...listed },
    ]) as ListItemRow[];
    const view = card(upcoming, 'percentage');

    expect(view.rating).toBeUndefined();
    expect(view.lines.at(0)).not.toHaveProperty('rating');
    expect(card(movieRow, 'percentage').rating).toBe(8.19);
  });

  it('should give a season and an episode the release facts the release hides read', () => {
    const firstAired = '2027-05-15T19:00:00.000Z';
    const [season, episode] = listItemRowsSchema.parse([
      { type: 'season', show, season: { number: 3, ids: { trakt: 7 }, first_aired: firstAired }, ...listed },
      {
        type: 'episode',
        show,
        episode: { season: 71, number: 1, ids: { trakt: 8 }, first_aired: firstAired },
        ...listed,
      },
    ]) as ListItemRow[];

    expect(card(season, 'rank').release).toEqual({ at: firstAired, status: null });
    expect(card(episode, 'rank').release).toEqual({ at: firstAired, status: null });
    expect(card(episodeRow, 'rank').release).toEqual({ at: null, status: null });
  });

  it('should put the show first on a season, then the sorted line', () => {
    expect(card(seasonRow, 'runtime')).toMatchObject({
      title: 'Season 2',
      href: '/shows/the-boys/seasons/2',
      seasonOf: { show: 1, number: 2 },
      lines: [{ text: 'The Boys', href: '/shows/the-boys' }, { text: '8h' }],
    });
  });

  it('should fall back to the show poster for a season whose own is missing', () => {
    const [bare] = listItemRowsSchema.parse([
      { type: 'season', show, season: { number: 9, ids: { trakt: 6 } }, ...listed },
    ]) as ListItemRow[];

    expect(card(bare, 'rank').image).toBe(
      `https://media.trakt.tv/seasons/6/thumb/poster.webp#fallback=${encodeURIComponent('https://media.trakt.tv/shows/1/thumb/poster.webp')}`,
    );
  });

  it('should number an episode, badge a premiere and show the added date', () => {
    expect(card(episodeRow, 'added')).toMatchObject({
      number: '1x01',
      episodeBadge: { label: 'Series Premiere' },
      lines: [{ text: 'The Boys' }, { text: 'Jan 2, 2026 3:04 PM' }],
      noteTitle: { title: '1x01 The Name of the Game', show: 'The Boys' },
    });
  });

  it('should leave the lines blank for sorts with nothing to show', () => {
    expect(card(movieRow, 'imdb_rating').lines).toEqual([
      { text: ' ', href: '/movies/heat-1995' },
      { text: ' ', href: '/movies/heat-1995' },
    ]);
    expect(card(personRow, 'percentage')).toMatchObject({ href: '/people/al-pacino', title: 'Al Pacino' });
    expect(card(personRow, 'percentage').lines.at(0)).toEqual({ text: ' ', href: '/people/al-pacino' });
  });

  it('should keep what the sort dividers group by, a season or episode under its show', () => {
    const listedAt = listed.listed_at;
    expect(card(movieRow, 'rank').sortFacts).toEqual({
      title: 'Heat',
      listedAt,
      released: { at: '1995-12-15', dateOnly: true },
      runtime: 170,
    });
    expect(card(seasonRow, 'rank').sortFacts).toEqual({ title: 'The Boys', listedAt, runtime: 480 });
    expect(card(episodeRow, 'rank').sortFacts).toEqual({ title: 'The Boys', listedAt });
    expect(card(personRow, 'rank').sortFacts).toEqual({ title: 'Al Pacino', listedAt });
  });

  it('should word Clean Up’s reasons, dropping ones og does not know', () => {
    const reasons = [{ type: 'ended', status: 'canceled', seasons: 4 }, { type: 'mood' }, { type: 'age', years: 6 }];
    const [flagged] = listItemRowsSchema.parse([
      { type: 'show', show, ...listed, cleanup_reasons: reasons },
    ]) as ListItemRow[];

    expect(card(flagged, 'cleanup').cleanupReasons).toEqual(['Canceled after 4 seasons', 'On your list 6 years']);
    expect(card(movieRow, 'cleanup')).not.toHaveProperty('cleanupReasons');
  });

  it('should skip rows the schema cannot read', () => {
    expect(
      listItemRowsSchema.parse([
        { type: 'movie', ...listed },
        { type: 'person', person: movie, ...listed },
      ]),
    ).toEqual([]);
  });
});
