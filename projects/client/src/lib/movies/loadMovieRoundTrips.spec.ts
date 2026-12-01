import { describe, expect, it } from 'vitest';
import { cachedApiRead } from '../api/cachedApiRead.ts';
import { withoutOfficialMark } from '../api/officialList.ts';
import type { ResponseCache } from '../api/ResponseCache.ts';
import { loadMovie } from './loadMovie.ts';

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=600' },
  });

const movie = (trakt: number, slug: string) => ({ ids: { trakt, slug }, title: slug, year: 1999 });

function answer(pathname: string): Response {
  if (pathname === '/movies/fight-club-1999') return json(movie(268, 'fight-club-1999'));
  if (pathname.endsWith('/lists/official/popular')) {
    return json([{ name: 'Fight Collection', item_count: 2, ids: { trakt: 7, slug: 'fight-collection' } }]);
  }
  if (pathname === '/lists/7/items/movie') {
    return json([{ movie: movie(268, 'fight-club-1999') }, { movie: movie(269, 'fight-club-2') }]);
  }
  return new Response(null, { status: 404 });
}

/**
 * A viewer's fetch through the data center's cache in front of an API that answers after a hop. A read's depth is one
 * more than the deepest read that had finished when it started, so the deepest one is the number of blocking round trips.
 */
function viewer() {
  const kept = new Map<string, Response>();
  const cache: ResponseCache = {
    match: (key) => Promise.resolve(kept.get(key)?.clone()),
    put: (key, response) => {
      kept.set(key, response);
      return Promise.resolve();
    },
  };
  const state = { finished: 0, deepest: 0, reads: [] as string[] };

  const fetchApi: typeof fetch = (input, init) => {
    const request = new Request(input, init);
    return cachedApiRead({
      request,
      cache,
      origin: 'https://og.trakt.tv',
      signedIn: true,
      load: async () => {
        const upstream = withoutOfficialMark(request);
        const depth = state.finished + 1;
        state.deepest = Math.max(state.deepest, depth);
        state.reads.push(new URL(upstream.url).pathname);
        await new Promise((resolve) => setTimeout(resolve, 5));
        state.finished = Math.max(state.finished, depth);
        return answer(new URL(upstream.url).pathname);
      },
    });
  };

  const load = async () => {
    state.finished = 0;
    state.deepest = 0;
    state.reads = [];
    const data = await loadMovie({
      fetch: fetchApi,
      token: 'abc',
      parent: () =>
        Promise.resolve({
          settings: null,
          user: null,
          datePreferences: { order: 'ymd', hour24: false, timeZone: 'UTC', weekStartDay: 0 },
        }),
      id: 'fight-club-1999',
    });
    return { data, roundTrips: state.deepest, reads: state.reads };
  };
  return { load };
}

describe('loadMovie round trips for a signed-in viewer', () => {
  it('should wait on two API round trips with a cold cache, the collection lists then its items', async () => {
    const { roundTrips, data } = await viewer().load();

    expect(roundTrips).toBe(2);
    expect(data.movie.collection?.next?.href).toBe('/movies/fight-club-2');
  });

  it('should wait on one API round trip with a warm cache, and show the same collection', async () => {
    const signedIn = viewer();
    await signedIn.load();

    const { roundTrips, reads, data } = await signedIn.load();

    expect(reads).not.toContain('/lists/7/items/movie');
    expect(reads).not.toContain('/movies/fight-club-1999/lists/official/popular');
    expect(roundTrips).toBe(1);
    expect(data.movie.collection?.next?.href).toBe('/movies/fight-club-2');
  });
});
