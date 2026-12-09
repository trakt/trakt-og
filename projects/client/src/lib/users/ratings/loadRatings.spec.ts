import { isRedirect } from '@sveltejs/kit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toProfileUser } from '../toProfileUser.ts';
import { loadRatings } from './loadRatings.ts';
const profile = toProfileUser({ username: 'tester', name: 'Tester', private: false, ids: { slug: 'tester' } });
const datePreferences = { order: 'mdy', hour24: false, timeZone: 'America/Los_Angeles', weekStartDay: 0 } as const;
const rows = Array.from({ length: 65 }, (_, i) => ({
  type: 'movie',
  rating: 1 + (i % 10),
  rated_at: `2026-09-${String(1 + (i % 28)).padStart(2, '0')}T00:00:00Z`,
  movie: { ids: { trakt: i + 1, slug: `movie-${i + 1}` }, title: `Movie ${i + 1}` },
}));
const seen: Request[] = [];
const server = setupServer(
  http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/ratings/, ({ request }) => {
    seen.push(request);
    const url = new URL(request.url);
    return HttpResponse.json(url.searchParams.get('limit') === 'all' ? rows : rows.slice(0, 60), {
      headers: { 'x-pagination-page': '1', 'x-pagination-page-count': '2', 'x-pagination-item-count': '65' },
    });
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());
const load = (filters = '', search = '', overrides = {}, token: string | null = null) =>
  loadRatings({
    fetch,
    locals: { token },
    params: { id: 'tester', filters },
    url: new URL(`https://og.trakt.tv/users/tester/ratings${search}`),
    cookies: { get: (name) => (name === 'filter-fade-ratings' ? 'rated,bogus' : undefined) },
    parent: () => Promise.resolve({ profile: { ...profile, ...overrides }, isSelf: false, datePreferences }),
  });
describe('loadRatings', () => {
  it("should pass on the API's cap, read before a browser sort replaces the headers", async () => {
    server.use(
      http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/ratings/, () =>
        HttpResponse.json(rows.slice(0, 25), {
          headers: { 'x-pagination-page-count': '1', 'x-pagination-item-count': '25', 'x-visitor-depth': '25' },
        }),
      ),
    );
    expect((await load('movies/all/rating/asc')).depth).toBe(25);
    expect((await load()).depth).toBe(25);
  });

  it("should page the native default with the signed-in viewer's token and honor fade cookies", async () => {
    const result = await load('movies/10', '', {}, 'viewer-token');
    expect(new URL(seen.at(0)?.url ?? '').pathname).toBe('/users/tester/ratings/movies/10');
    expect(seen.at(0)?.headers.get('authorization')).toBe('Bearer viewer-token');
    expect(new URL(seen.at(0)?.url ?? '').searchParams.get('limit')).toBe('60');
    expect(result.total).toBe(65);
    expect(result.cards).toHaveLength(60);
    expect(result.days.length).toBeGreaterThan(0);
    expect(result.fadeHide).toEqual({ fade: ['rated'], hide: [] });
  });
  it('should sort the whole list before taking a page and clamp an excessive page', async () => {
    const result = await load('movies/all/rating/asc', '?page=99');
    expect(new URL(seen.at(0)?.url ?? '').searchParams.get('limit')).toBe('all');
    expect(result.page).toEqual({ type: 'paginated', current: 2, total: 2 });
    expect(result.cards).toHaveLength(5);
    expect(result.cards.every((card) => card.ownerRating === 1)).toBe(true);
    expect(result.days).toEqual([]);
  });
  it('should omit the worker-rejected all stars segment for seasons', async () => {
    await load('seasons/all/added/desc');
    expect(new URL(seen.at(0)?.url ?? '').pathname).toBe('/users/tester/ratings/seasons');
  });
  it('should 301 an unknown or default segment to the spelling its links use, keeping the query', async () => {
    const unknown = await load('movies/zzqx', '?page=2').catch((error: unknown) => error);
    expect(isRedirect(unknown) && unknown.location).toBe('/users/tester/ratings/movies?page=2');
    const spelledOut = await load('all/all/added/asc').catch((error: unknown) => error);
    expect(isRedirect(spelledOut) && spelledOut.location).toBe('/users/tester/ratings');
  });
  it('should read a private profile the viewer may see with the token, once', async () => {
    server.use(
      http.get(/^https:\/\/api\.trakt\.tv\/users\/tester\/ratings/, ({ request }) => {
        seen.push(request);
        if (!request.headers.has('authorization')) return new HttpResponse(null, { status: 401 });
        return HttpResponse.json(rows.slice(0, 3), { headers: { 'x-pagination-item-count': '3' } });
      }),
    );
    expect((await load('', '', { isPrivate: true }, 'abc')).cards).toHaveLength(3);
    expect(seen.flatMap((r) => r.headers.get('authorization') ?? [])).toEqual(['Bearer abc']);
  });
  it('should leave a locked profile empty and never send the token', async () => {
    expect((await load('', '', { isPrivate: true, isLocked: true }, 'abc')).cards).toEqual([]);
    expect(seen.every((r) => !r.headers.has('authorization'))).toBe(true);
  });
  it('should reject malformed proxy bodies and surface API errors', async () => {
    server.use(http.get(/ratings/, () => HttpResponse.json([{ broken: true }], { headers: { 'x-runtime': '0.2' } })));
    await expect(load()).rejects.toMatchObject({ status: 502 });
    server.use(http.get(/ratings/, () => new HttpResponse(null, { status: 404 })));
    await expect(load()).rejects.toMatchObject({ status: 404 });
  });
});
