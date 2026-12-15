import { describe, expect, it } from 'vitest';
import { toEpisodeSummary } from './toEpisodeSummary.ts';
const episode = {
  season: 1,
  number: 2,
  title: 'Second',
  ids: { trakt: 102 },
  first_aired: '2008-01-28T02:00:00Z',
  number_abs: 2,
};
const member = {
  person: { name: 'Vince Gilligan', ids: { trakt: 1, slug: 'vince-gilligan' } },
  jobs: ['Director'],
  job: 'Director',
};
const base: Parameters<typeof toEpisodeSummary>[0] = {
  show: {
    title: 'Breaking Bad',
    ids: { trakt: 1388, slug: 'breaking-bad', imdb: 'tt0903747', tmdb: 1396 },
    runtime: 45,
    network: 'AMC',
    country: 'us',
    languages: ['en'],
    genres: ['crime'],
  },
  season: { number: 1, ids: { trakt: 3950 } },
  episode,
  seasons: [
    { number: 0, episodes: [{ season: 0, number: 1, ids: { trakt: 99 } }] },
    {
      number: 2,
      episodes: [{ season: 2, number: 1, title: 'Third', ids: { trakt: 103 } }],
    },
    { number: 1, episodes: [episode, { season: 1, number: 1, title: 'Pilot', ids: { trakt: 101 } }] },
  ],
  people: { cast: [], crew: { directing: [member], writing: [{ ...member, jobs: ['Writer', 'Story'] }] } },
  ratings: { rating: 8.2, votes: 1600 },
  stats: { watchers: 10, plays: 20, comments: 3, lists: 4, votes: 1600 },
  datePreferences: { order: 'dmy', hour24: true, timeZone: 'America/Los_Angeles', weekStartDay: 1 },
  now: new Date('2026-01-01T00:00:00Z'),
  episodeTypeTags: true,
  otherSiteRatings: true,
};
describe('toEpisodeSummary', () => {
  it('should step up through the show and the season by number, then by its own title when it has one', () => {
    expect(toEpisodeSummary(base).parents.map(({ title }) => title)).toEqual(['Breaking Bad', 'Season 1']);
    const titled = toEpisodeSummary({ ...base, season: { ...base.season, title: 'The Beginning' } });
    expect(titled.parents.map(({ title }) => title)).toEqual(['Breaking Bad', 'Season 1', 'The Beginning']);
    expect(titled.parents.at(2)?.href).toBe(titled.parents.at(1)?.href);
  });

  it('should map episode facts with viewer time zone and shared crew notes', () => {
    const view = toEpisodeSummary(base);
    expect(view.fullTitle).toBe('Breaking Bad 1x02 Second');
    expect(view.facts.aired).toEqual({ label: 'Aired', date: '27 January 2008 18:00' });
    expect(view.facts.runtime).toBe('45m');
    expect(view.facts.directors.at(0)?.href).toBe('/people/vince-gilligan');
    expect(view.facts.writers.at(0)?.note).toBe('story');
  });
  it('should link narrow show filters to the all-time watched chart and genres to popular', () => {
    const { facts } = toEpisodeSummary(base);
    expect(facts.network?.href).toBe('/shows/watched/all?networks=AMC');
    expect(facts.country?.href).toBe('/shows/watched/all?countries=us');
    expect(facts.languages.at(0)?.href).toBe('/shows/watched/all?languages=en');
    expect(facts.genres.at(0)?.href).toBe('/shows/popular?genres=crime');
  });
  it('should navigate across seasons in number order with accessible episode names', () => {
    const view = toEpisodeSummary(base);
    expect(view.previous).toEqual({
      href: '/shows/breaking-bad/seasons/1/episodes/1',
      label: 'Previous episode: 1x01 Pilot',
    });
    expect(view.next?.href).toBe('/shows/breaking-bad/seasons/2/episodes/1');
    expect(view.episodeLinks.map(({ text }) => text)).toEqual(['1', '2']);
    expect(view.episodeLinks.find(({ selected }) => selected)?.text).toBe('2');
  });
  it('should omit first and last neighbours and keep specials separate', () => {
    expect(toEpisodeSummary({ ...base, episode: { ...episode, number: 1 } }).previous).toBeUndefined();
    expect(toEpisodeSummary({ ...base, episode: { ...episode, season: 2, number: 1 } }).next).toBeUndefined();
    const special = toEpisodeSummary({ ...base, episode: { ...episode, season: 0, number: 1 } });
    expect(special.previous).toBeUndefined();
    expect(special.next).toBeUndefined();
  });
  it('should handle anime absolute numbers, future ratings and hidden tags', () => {
    const view = toEpisodeSummary({
      ...base,
      show: { ...base.show, genres: ['anime'] },
      episode: { ...episode, first_aired: '2027-01-01T00:00:00Z' },
      episodeTypeTags: false,
    });
    expect(view.number).toBe('1x02 (2)');
    expect(view.rating).toBeUndefined();
    expect(view.type).toBeUndefined();
    expect(view.facts.aired?.label).toBe('Airs');
  });
  it('should open an episode streaming before it airs to watches and ratings, with both dates, streaming first', () => {
    const view = toEpisodeSummary({
      ...base,
      episode: {
        ...episode,
        first_aired: '2026-01-04T02:00:00Z',
        released: '2025-12-31',
        effective_release_date: '2025-12-31T14:00:00Z',
      },
    });
    expect(view).toMatchObject({ aired: true, watchable: true });
    expect(view.rating).toBeDefined();
    expect(view.facts.streams).toEqual({ label: 'Streamed', date: '31 December 2025' });
    expect(view.facts.aired).toEqual({ label: 'Airs', date: '3 January 2026 18:00' });
    expect(Object.keys(view.facts).slice(0, 2)).toEqual(['streams', 'aired']);
  });
  it('should say Streams for a streaming day still to come, and leave it out when it streams the day it airs', () => {
    const upcoming = (released: string, first_aired: string) =>
      toEpisodeSummary({
        ...base,
        episode: { ...episode, first_aired, released, effective_release_date: `${released}T14:00:00Z` },
      }).facts.streams;
    expect(upcoming('2026-01-05', '2026-01-08T02:00:00Z')).toEqual({ label: 'Streams', date: '5 January 2026' });
    expect(upcoming('2026-01-07', '2026-01-08T02:00:00Z')).toBeUndefined();
  });
  it('should open an episode to watches a day before it is out, with no ratings yet', () => {
    const tomorrow = toEpisodeSummary({ ...base, episode: { ...episode, first_aired: '2026-01-01T23:00:00Z' } });
    expect(tomorrow).toMatchObject({ aired: false, watchable: true, rating: undefined });
    const later = toEpisodeSummary({ ...base, episode: { ...episode, first_aired: '2026-01-02T01:00:00Z' } });
    expect(later.watchable).toBe(false);
  });
  it("should list the season's regulars apart from the episode's own guest stars", () => {
    const actor = (name: string) => ({
      person: { name, ids: { trakt: 1, slug: name } },
      character: 'Self',
      characters: ['Self'],
    });
    const view = toEpisodeSummary({
      ...base,
      people: { ...base.people, cast: [actor('host')], guest_stars: [actor('guest')] },
    });
    expect(view.cast.map(({ name }) => name)).toEqual(['host']);
    expect(view.guestStars.map(({ name }) => name)).toEqual(['guest']);
  });
  it('should omit actor episode counts and duplicate original titles', () => {
    const cast = {
      person: { name: 'Actor', ids: { trakt: 1, slug: 'actor' } },
      characters: ['Guest'],
      episode_count: 3,
      character: '',
    };
    const view = toEpisodeSummary({
      ...base,
      people: { cast: [cast], guest_stars: [cast] },
      episode: { ...episode, original_title: 'Second' },
    });
    expect(view.cast.at(0)?.episodes).toBeFalsy();
    expect(view.guestStars.at(0)?.episodes).toBeFalsy();
    expect(view.facts.originalTitle).toBeUndefined();
  });
  it('should link out like its subpages, searching IMDB for an episode without an id', () => {
    const links = toEpisodeSummary({ ...base, show: { ...base.show, ids: { ...base.show.ids, tvdb: 81189 } } }).links;
    expect(links.map(({ label }) => label)).toEqual(['IMDB', 'TMDB', 'Wikipedia']);
    expect(links.at(0)?.href).toBe('https://www.imdb.com/find?q=Breaking+Bad+Second&s=ep');
  });
  it('should list only the episodes of its own season in the strip', () => {
    const view = toEpisodeSummary({ ...base, episode: { ...episode, season: 2, number: 1 } });
    expect(view.episodeLinks).toEqual([
      {
        text: '1',
        href: '/shows/breaking-bad/seasons/2/episodes/1',
        selected: true,
      },
    ]);
  });
});
