import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toProfileUser } from '../toProfileUser.ts';
import { loadHistory } from './loadHistory.ts';

const profile = toProfileUser({ username: 'tester', name: 'Tester', private: false, ids: { slug: 'tester' } });
const datePreferences = { order: 'mdy', hour24: false, timeZone: 'America/Los_Angeles', weekStartDay: 0 } as const;
const show = { title: 'Breaking Bad', ids: { trakt: 1388, slug: 'breaking-bad' }, runtime: 47 };
const play = {
  id: 9,
  watched_at: '2026-09-29T16:23:00.000Z',
  show,
  episode: { ids: { trakt: 104 }, season: 2, number: 4, title: 'Number the Stars' },
};
const pages = { 'X-Pagination-Page': '1', 'X-Pagination-Page-Count': '2', 'X-Pagination-Item-Count': '61' };
const seen: Request[] = [];
const server = setupServer(
  http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/history/, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([play], { headers: pages });
  }),
  http.get('https://api.trakt.tv/users/tester/watched/shows', ({ request }) => {
    seen.push(request);
    return HttpResponse.json([{ plays: 3, last_watched_at: play.watched_at, show }], { headers: pages });
  }),
  http.get('https://api.trakt.tv/shows/1388/seasons/2', () =>
    HttpResponse.json([{ first_aired: '2009-03-09T02:00:00.000Z' }, { first_aired: '2010-05-31T02:00:00.000Z' }]),
  ),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

type Options = { type?: string; sort?: string; query?: string; token?: string | null; signedIn?: boolean };
const load = ({ type, sort, query = '', token = null, signedIn = true }: Options = {}, overrides = {}) =>
  loadHistory({
    fetch,
    locals: { token },
    params: { id: 'tester', type, sort },
    url: new URL(`https://og.trakt.tv/users/tester/history${type ? `/${type}` : ''}${query}`),
    cookies: { get: (name: string) => (name === 'filter-fade-history' ? 'watched,bogus' : undefined) },
    parent: () =>
      Promise.resolve({
        profile: { ...profile, ...overrides },
        stats: null,
        user: signedIn ? { slug: 'viewer' } : null,
        datePreferences,
      }),
  });
const requested = () => seen.map((request) => new URL(request.url)).map(({ pathname, search }) => pathname + search);

describe('loadHistory', () => {
  it("should pass on the API's cap on someone else's history", async () => {
    server.use(
      http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/history/, () =>
        HttpResponse.json([play], { headers: { ...pages, 'X-Visitor-Depth': '25' } }),
      ),
    );
    expect((await load({ signedIn: false })).depth).toBe(25);
  });

  it('should pass on no cap for a whole history', async () => {
    expect((await load()).depth).toBeNull();
  });

  it('should read one item with its filters, without the token, and name it in the band', async () => {
    const result = await load({ type: 'episodes', query: '?season=333403&start_at=2026-09-01&genres=drama' });
    expect(requested()).toEqual([
      '/users/tester/history/seasons/333403?extended=full&page=1&limit=60&start_at=2026-09-01T07%3A00%3A00.000Z&genres=drama',
    ]);
    expect(seen[0]?.headers.has('authorization')).toBe(false);
    expect(result).toMatchObject({
      band: {
        type: 'season',
        title: 'Season 2',
        href: '/shows/breaking-bad/seasons/2',
        year: '2009 - 2010',
        parents: [{ title: 'Breaking Bad', item: { type: 'show', id: 1388 } }],
      },
      screenshots: true,
      counts: { plays: 61 },
      fadeHide: { fade: ['watched'], hide: [] },
      dividers: true,
      page: { current: 1, total: 2 },
    });
    expect(result.days[0]?.cards[0]).toMatchObject({ variant: 'screenshot', show: { text: 'Breaking Bad' } });
  });

  it('should read every play from the earliest date, so the count is the plays the API pages', async () => {
    const result = await load();
    expect(requested()).toEqual([
      '/users/tester/history?extended=full&page=1&limit=60&start_at=1000-01-01T00%3A00%3A00.000Z',
    ]);
    expect(result.counts).toEqual({ plays: 61 });
    expect(result.page).toMatchObject({ current: 1, total: 2 });
  });

  it('should page the watched list on the Shows tab', async () => {
    const result = await load({ type: 'shows' });
    expect(requested()).toEqual(['/users/tester/watched/shows?extended=full&page=1&limit=60']);
    expect(result.counts).toEqual({ unique: { count: 61, noun: 'show' } });
    expect(result.days[0]?.cards[0]).toMatchObject({
      type: 'show',
      image: 'https://media.trakt.tv/shows/1388/thumb/poster.webp',
    });
  });

  it('should group the filtered plays by show on a filtered Shows tab', async () => {
    const result = await load({ type: 'shows', query: '?genres=drama' });
    expect(requested()).toEqual([
      '/users/tester/history/shows?extended=full&page=1&limit=250&start_at=1000-01-01T00%3A00%3A00.000Z&genres=drama',
      '/users/tester/history/shows?extended=full&page=2&limit=250&start_at=1000-01-01T00%3A00%3A00.000Z&genres=drama',
    ]);
    expect(result.counts).toEqual({ unique: { count: 1, noun: 'show' } });
    expect(result.page).toEqual({ type: 'paginated', current: 1, total: 1 });
  });

  it("should keep OG's sort segments, and 301 an unknown or default one to the page's own spelling", async () => {
    await expect(load({ type: 'movies', sort: 'popularity/asc', query: '?genres=drama' })).rejects.toMatchObject({
      status: 301,
      location: '/users/tester/history/movies?genres=drama',
    });
    await expect(load({ type: 'shows', sort: 'added/desc' })).rejects.toMatchObject({
      status: 301,
      location: '/users/tester/history/shows',
    });
    await expect(load({ type: 'episodes', sort: 'plays/asc', query: '?movie=1' })).rejects.toMatchObject({
      status: 301,
      location: '/users/tester/history/movies?movie=1',
    });
  });

  it('should sort the whole watched list here on any sort but Watched Date', async () => {
    const movie = (trakt: number, title: string, plays: number) => ({
      plays,
      last_watched_at: play.watched_at,
      movie: { title, ids: { trakt, slug: title.toLowerCase() }, runtime: 100 },
    });
    server.use(
      http.get('https://api.trakt.tv/users/tester/watched/movies', ({ request }) => {
        seen.push(request);
        const first = new URL(request.url).searchParams.get('page') === '1';
        return HttpResponse.json(first ? [movie(1, 'Heat', 2)] : [movie(2, 'Ronin', 5)], { headers: pages });
      }),
    );
    const result = await load({ type: 'movies', sort: 'time/asc' });
    expect(requested()).toEqual([
      '/users/tester/watched/movies?extended=full&page=1&limit=250',
      '/users/tester/watched/movies?extended=full&page=2&limit=250',
    ]);
    expect(result).toMatchObject({
      sort: { by: 'time', how: 'asc' },
      charted: true,
      counts: { unique: { count: 61, noun: 'movie' } },
    });
    expect(result.days.flatMap((day) => day.cards).map(({ title, subtitles }) => ({ title, subtitles }))).toEqual([
      { title: 'Ronin', subtitles: ['8h 20m', '5 plays'] },
      { title: 'Heat', subtitles: ['3h 20m', '2 plays'] },
    ]);
  });

  it("should read all of one item's plays to run them oldest first", async () => {
    server.use(
      http.get('https://api.trakt.tv/users/tester/history/shows/1388', ({ request }) => {
        seen.push(request);
        const first = new URL(request.url).searchParams.get('page') === '1';
        return HttpResponse.json([first ? play : { ...play, id: 8, watched_at: '2026-09-01T16:00:00.000Z' }], {
          headers: pages,
        });
      }),
    );
    const result = await load({ type: 'episodes', sort: 'added/desc', query: '?show=1388' });
    expect(requested()).toEqual([
      '/users/tester/history/shows/1388?extended=full&page=1&limit=250&start_at=1000-01-01T00%3A00%3A00.000Z',
      '/users/tester/history/shows/1388?extended=full&page=2&limit=250&start_at=1000-01-01T00%3A00%3A00.000Z',
    ]);
    expect(result).toMatchObject({ sort: { by: 'added', how: 'desc' }, charted: false, counts: { plays: 61 } });
    expect(result.days.map(({ cards }) => cards.map(({ key }) => key))).toEqual([[8], [9]]);
  });

  it("should chart one show's plays by episode on any other sort", async () => {
    const episode = (id: number, number: number, title: string) => ({
      ...play,
      id,
      episode: { ids: { trakt: 100 + number }, season: 1, number, title, first_aired: `2008-0${number}-20T02:00:00Z` },
    });
    server.use(
      http.get('https://api.trakt.tv/users/tester/history/shows/1388', ({ request }) => {
        seen.push(request);
        return HttpResponse.json([episode(3, 2, 'Cat’s in the Bag...'), episode(2, 1, 'Pilot'), episode(1, 2, '')], {
          headers: { ...pages, 'X-Pagination-Page-Count': '1', 'X-Pagination-Item-Count': '3' },
        });
      }),
    );
    const result = await load({ type: 'episodes', sort: 'released/desc', query: '?show=1388' });
    expect(result).toMatchObject({
      charted: true,
      band: { type: 'show', title: 'Breaking Bad' },
      counts: { unique: { count: 2, noun: 'episode' }, plays: 3 },
    });
    expect(
      result.days
        .flatMap(({ cards }) => cards)
        .map(({ number, subtitles, variant }) => ({ number, subtitles, variant })),
    ).toEqual([
      { number: '1x01', subtitles: ['Jan 19, 2008 6:00 PM', '1 play'], variant: 'screenshot' },
      { number: '1x02', subtitles: ['Feb 19, 2008 6:00 PM', '2 plays'], variant: 'screenshot' },
    ]);
  });

  it("should 301 one title's plays to its type: Movies for a movie, Episodes for the rest", async () => {
    await expect(load({ query: '?movie=55753' })).rejects.toMatchObject({
      status: 301,
      location: '/users/tester/history/movies?movie=55753',
    });
    await expect(load({ type: 'shows', query: '?season=3701' })).rejects.toMatchObject({
      status: 301,
      location: '/users/tester/history/episodes?season=3701',
    });
  });

  it("should 301 without leaving the frame's own redirect unhandled", async () => {
    const unhandled: unknown[] = [];
    const track = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', track);
    const frame = Promise.reject(Object.assign(new Error('frame'), { status: 301, location: '/users/tester' }));
    await expect(
      loadHistory({
        fetch,
        locals: { token: null },
        params: { id: 'TESTER', type: undefined, sort: undefined },
        url: new URL('https://og.trakt.tv/users/TESTER/history?movie=1'),
        cookies: { get: () => undefined },
        parent: () => frame,
      }),
    ).rejects.toMatchObject({ status: 301, location: '/users/TESTER/history/movies?movie=1' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', track);
    expect(unhandled).toEqual([]);
  });

  it('should send signed-out visitors past page 1 to sign in', async () => {
    await expect(load({ query: '?page=2', signedIn: false })).rejects.toMatchObject({
      status: 302,
      location: '/signin?redirect_to=%2Fusers%2Ftester%2Fhistory%3Fpage%3D2',
    });
  });

  describe('privacy', () => {
    const tokens = () => seen.flatMap((request) => request.headers.get('authorization') ?? []);
    const privateHistory = () =>
      server.use(
        http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/history/, ({ request }) => {
          seen.push(request);
          if (!request.headers.has('authorization')) return new HttpResponse(null, { status: 401 });
          return HttpResponse.json([play], { headers: pages });
        }),
      );

    it('should read a private profile the viewer may see with the token, once', async () => {
      privateHistory();
      const result = await load({ token: 'viewer-token' }, { isPrivate: true });
      expect(result.days).toHaveLength(1);
      expect(tokens()).toEqual(['Bearer viewer-token']);
    });

    it('should make only the token read once a bare date has waited on the frame', async () => {
      privateHistory();
      await load({ token: 'viewer-token', query: '?start_at=2026-09-01' }, { isPrivate: true });
      expect(seen.map((request) => request.headers.get('authorization'))).toEqual(['Bearer viewer-token']);
    });

    it('should show only the frame of a locked profile and never send the token', async () => {
      expect((await load({ token: 'viewer-token' }, { isPrivate: true, isLocked: true })).days).toEqual([]);
      expect(tokens()).toEqual([]);
      seen.length = 0;
      await load({ token: 'viewer-token', query: '?start_at=2026-09-01' }, { isPrivate: true, isLocked: true });
      expect(seen).toEqual([]);
    });
  });

  it('should report missing items and bad responses', async () => {
    server.use(http.get(/history/, () => new HttpResponse(null, { status: 404 })));
    await expect(load({ type: 'movies', query: '?movie=1' })).rejects.toMatchObject({ status: 404 });
    server.use(http.get(/history/, () => HttpResponse.json([{ id: 1 }])));
    await expect(load()).rejects.toMatchObject({ status: 502 });
  });
});
