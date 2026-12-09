import { isRedirect } from '@sveltejs/kit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toProfileUser } from '../toProfileUser.ts';
import { loadLibrary } from './loadLibrary.ts';

const profile = toProfileUser({ username: 'tester', name: 'Tester', private: false, ids: { slug: 'tester' } });
const datePreferences = { order: 'mdy', hour24: false, timeZone: 'America/Los_Angeles', weekStartDay: 0 } as const;
const show = { title: 'Breaking Bad', ids: { trakt: 1388, slug: 'breaking-bad' }, runtime: 47 };
const metadata = { media_type: 'dvd', resolution: null, hdr: null, audio: null, audio_channels: null, '3d': null };
const movie = {
  type: 'movie',
  collected_at: '2026-09-29T19:23:00.000Z',
  metadata,
  movie: { title: 'Fight Club', ids: { trakt: 432, slug: 'fight-club-1999' }, runtime: 139 },
  episode: null,
  show: null,
};
const pages = { 'X-Pagination-Page': '1', 'X-Pagination-Page-Count': '2', 'X-Pagination-Item-Count': '61' };
const seen: Request[] = [];
const server = setupServer(
  http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/collection\/(media|movies)/, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([movie], { headers: pages });
  }),
  http.get('https://api.trakt.tv/users/tester/collection/shows', ({ request }) => {
    seen.push(request);
    const row = { last_collected_at: movie.collected_at, show, seasons: [{ number: 1, episodes: [{ number: 1 }] }] };
    return HttpResponse.json([row], { headers: pages });
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

type Options = { type?: string; sort?: string; query?: string; token?: string | null; isSelf?: boolean };
const load = ({ type, sort, query = '', token = null, isSelf = false }: Options = {}, overrides = {}) =>
  loadLibrary({
    fetch,
    locals: { token },
    params: { id: 'tester', type, sort },
    url: new URL(`https://og.trakt.tv/users/tester/library${query}`),
    cookies: { get: (name: string) => (name === 'filter-fade-library' ? 'collected,bogus' : undefined) },
    parent: () => Promise.resolve({ profile: { ...profile, ...overrides }, isSelf, datePreferences }),
  });
const requested = () => seen.map((request) => new URL(request.url)).map(({ pathname, search }) => pathname + search);

describe('loadLibrary', () => {
  it("should pass on the API's cap on someone else's library", async () => {
    server.use(
      http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/collection\/media/, () =>
        HttpResponse.json([movie], { headers: { ...pages, 'X-Visitor-Depth': '25' } }),
      ),
    );
    expect((await load()).depth).toBe(25);
  });

  it('should read the sorted movies with the date range, without the token', async () => {
    const result = await load({ type: 'movies', sort: 'title/asc', query: '?start_at=2026-09-01&page=2' });
    expect(requested()).toEqual([
      '/users/tester/collection/movies?extended=full&page=2&limit=60&sort_by=title&sort_how=asc&start_at=2026-09-01T07%3A00%3A00.000Z',
    ]);
    expect(seen[0]?.headers.has('authorization')).toBe(false);
    expect(result).toMatchObject({
      sort: { by: 'title', how: 'asc' },
      range: { startAt: '2026-09-01T07:00:00.000Z' },
      total: 61,
      days: [],
      fadeHide: { fade: ['collected'], hide: [] },
    });
  });

  it.each([
    ['digital', '&available_on=digital'],
    ['other', '&available_on=other'],
    ['plex', ''],
  ])('should filter the %s source', async (source, filter) => {
    const result = await load({ query: `?source=${source}` });
    expect(requested()).toEqual([
      `/users/tester/collection/media?extended=full&page=1&limit=60&sort_by=added&sort_how=desc${filter}`,
    ]);
    expect(result.source).toBe(filter ? source : 'all');
  });

  it("should group Added Date by day on All Types, read with the owner's token", async () => {
    const result = await load({ isSelf: true, token: 'viewer-token' });
    const media = '/users/tester/collection/media?extended=full&page=1&limit=60&sort_by=added&sort_how=desc';
    expect(requested()).toEqual([media]);
    expect(seen.at(-1)?.headers.get('authorization')).toBe('Bearer viewer-token');
    expect(result.days).toHaveLength(1);
  });

  it('should read one page of the Shows tab on Added Date, which the API serves newest first', async () => {
    const result = await load({ type: 'shows' });
    expect(requested()).toEqual(['/users/tester/collection/shows?extended=full&page=1&limit=60']);
    expect(result.cards[0]).toMatchObject({
      subtitles: ['1 episode', 'Sep 29, 2026 12:23 PM'],
      image: 'https://media.trakt.tv/shows/1388/thumb/poster.webp',
    });
  });

  it('should read every page of the Shows tab and sort it here on any other sort', async () => {
    const result = await load({ type: 'shows', sort: 'added/desc', query: '?source=digital' });
    expect(requested()).toEqual([
      '/users/tester/collection/shows?extended=full&page=1&limit=250&available_on=digital',
      '/users/tester/collection/shows?extended=full&page=2&limit=250&available_on=digital',
    ]);
    expect(result).toMatchObject({
      sort: { by: 'added', how: 'desc' },
      total: 61,
      page: { current: 1, total: 1 },
    });
    expect(result.cards).toHaveLength(2);
  });

  it('should 301 a sort the type lacks to the type, keeping the query', async () => {
    const thrown = await load({ type: 'movies', sort: 'episodes', query: '?source=plex' }).catch(
      (error: unknown) => error,
    );
    expect(isRedirect(thrown) && thrown.location).toBe('/users/tester/library/movies?source=plex');
  });

  it('should 301 the spelled-out All Types away', async () => {
    const thrown = await load({ type: 'all' }).catch((error: unknown) => error);
    expect(isRedirect(thrown) && thrown.location).toBe('/users/tester/library');
  });

  describe('privacy', () => {
    const tokens = () => seen.flatMap((request) => request.headers.get('authorization') ?? []);
    const privateLibrary = () =>
      server.use(
        http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/collection\/media/, ({ request }) => {
          seen.push(request);
          return HttpResponse.json(request.headers.has('authorization') ? [movie] : [], { headers: pages });
        }),
      );

    it('should read a private library the viewer may see with the token, once', async () => {
      privateLibrary();
      const result = await load({ token: 'abc' }, { isPrivate: true });
      expect(result.cards).toHaveLength(1);
      expect(tokens()).toEqual(['Bearer abc']);
    });

    it('should make only the token read once a bare date has waited on the frame', async () => {
      privateLibrary();
      await load({ token: 'abc', query: '?start_at=2026-09-01' }, { isPrivate: true });
      expect(seen.map((request) => request.headers.get('authorization'))).toEqual(['Bearer abc']);
    });

    it('should skip a locked library and never send the token', async () => {
      expect((await load({ token: 'abc' }, { isPrivate: true, isLocked: true })).cards).toEqual([]);
      expect(tokens()).toEqual([]);
      seen.length = 0;
      await load({ token: 'abc', query: '?start_at=2026-09-01' }, { isPrivate: true, isLocked: true });
      expect(seen).toEqual([]);
    });
  });

  it('should fail on an off-contract body', async () => {
    server.use(http.get(/collection\/media/, () => HttpResponse.json([{ nope: true }])));
    await expect(load()).rejects.toMatchObject({ status: 502 });
  });
});
