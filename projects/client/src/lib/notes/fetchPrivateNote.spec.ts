import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createRecentReads } from '../api/recentReads.ts';
import { fetchPrivateNote } from './fetchPrivateNote.ts';

const seen: Request[] = [];
const server = setupServer(
  http.get('https://api.trakt.tv/v3/users/me/notes/:type/:slug', ({ request }) => {
    seen.push(request);
    return HttpResponse.json([
      { id: 8, notes: 'Rewatch it', created_at: null, updated_at: '2026-09-29T12:00:00.000Z', type: 'note' },
    ]);
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

describe('fetchPrivateNote', () => {
  it("should read the note with the fetch it is given, and no token of its own, as the browser's does", async () => {
    const signedIn: typeof fetch = (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set('Authorization', 'Bearer viewer');
      return fetch(input, { ...init, headers });
    };

    const note = await fetchPrivateNote({ fetch: signedIn, token: null, item: { type: 'movie', id: 1, slug: 'x' } });

    expect(note).toMatchObject({ id: 8, text: 'Rewatch it' });
    expect(seen.at(0)?.headers.get('authorization')).toBe('Bearer viewer');
  });

  describe('kept in the browser', () => {
    const row = (trakt: number, id: number, text: string) => ({
      attached_to: { type: 'movie' },
      type: 'movie',
      movie: { title: `Movie ${trakt}`, ids: { trakt, slug: `movie-${trakt}` } },
      note: { id, privacy: 'private', notes: text, created_at: null, updated_at: '2026-09-29T12:00:00.000Z' },
    });
    const kept = () => ({ memory: createRecentReads(), v3: { unavailable: false } });
    const listing = () => {
      const lists: Request[] = [];
      server.use(
        http.get('https://api.trakt.tv/v3/users/me/notes/:type/:slug', ({ request }) => {
          seen.push(request);
          return HttpResponse.json({}, { status: 403 });
        }),
        http.get('https://api.trakt.tv/users/me/notes/movies', ({ request }) => {
          lists.push(request);
          return HttpResponse.json([row(1, 10, 'One'), row(2, 11, 'Two')]);
        }),
      );
      return lists;
    };

    it('should stop asking v3 once it says it is unavailable', async () => {
      const lists = listing();
      const shared = kept();
      const item = (id: number) => ({ type: 'movie', id, slug: `movie-${id}` }) as const;

      expect(await fetchPrivateNote({ fetch, token: null, item: item(1), kept: shared })).toMatchObject({
        text: 'One',
      });
      expect(await fetchPrivateNote({ fetch, token: null, item: item(2), kept: shared })).toMatchObject({
        text: 'Two',
      });
      expect(await fetchPrivateNote({ fetch, token: null, item: item(3), kept: shared })).toBeNull();

      expect(seen).toHaveLength(1);
      expect(lists).toHaveLength(1);
    });

    it('should read the listing again once the kept reads are let go', async () => {
      const lists = listing();
      const shared = kept();
      const item = { type: 'movie', id: 1, slug: 'movie-1' } as const;

      await fetchPrivateNote({ fetch, token: null, item, kept: shared });
      shared.memory.forget();
      await fetchPrivateNote({ fetch, token: null, item, kept: shared });

      expect(lists).toHaveLength(2);
    });

    it('should not keep a listing that failed to load', async () => {
      const lists = listing();
      server.use(http.get('https://api.trakt.tv/users/me/notes/movies', () => HttpResponse.json({}, { status: 500 })));
      const shared = kept();
      const item = { type: 'movie', id: 1, slug: 'movie-1' } as const;

      expect(await fetchPrivateNote({ fetch, token: null, item, kept: shared })).toBeNull();
      server.use(http.get('https://api.trakt.tv/users/me/notes/movies', () => HttpResponse.json([row(1, 10, 'One')])));
      expect(await fetchPrivateNote({ fetch, token: null, item, kept: shared })).toMatchObject({ text: 'One' });
      expect(lists).toHaveLength(0);
    });
  });

  it('should come back null when the read fails', async () => {
    server.use(
      http.get('https://api.trakt.tv/v3/users/me/notes/:type/:slug', () => new HttpResponse(null, { status: 401 })),
    );

    expect(await fetchPrivateNote({ fetch, token: null, item: { type: 'show', id: 2, slug: 'y' } })).toBeNull();
  });
});
