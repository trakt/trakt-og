import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { api } from '../api/api.ts';
import { sectionsClient } from './sectionsClient.ts';
import type { SummaryMedia } from './SummaryMedia.ts';

const API = 'https://api.trakt.tv';
const movie: SummaryMedia = { type: 'movie', id: 1, slug: 'deadpool-2016', title: 'Deadpool (2016)' };

const user = (slug: string) => ({ username: slug, private: false, deleted: false, ids: { slug, trakt: 1 } });
const comment = (id: number) => ({
  id,
  parent_id: 0,
  created_at: '2020-01-01T00:00:00.000Z',
  updated_at: '2020-01-01T00:00:00.000Z',
  comment: 'Great fun.',
  spoiler: false,
  review: false,
  replies: 0,
  likes: 1,
  user_stats: { rating: null, play_count: 1, completed_count: 1 },
  user: user('sean'),
});
const list = (id: number, type: string, likes = 0) => ({
  name: `List ${id}`,
  privacy: 'public',
  share_link: '',
  type,
  display_numbers: false,
  allow_comments: true,
  sort_by: 'rank',
  sort_how: 'asc',
  created_at: '2020-01-01T00:00:00.000Z',
  updated_at: '2020-01-01T00:00:00.000Z',
  item_count: 1,
  comment_count: 0,
  likes,
  ids: { trakt: id, slug: `list-${id}` },
  user: user('sean'),
});

const seen: Request[] = [];
// Kept apart from `seen`: every activity load asks for it, and the path checks are about the item's own routes.
const followingRequests: Request[] = [];
const liveRequests: Request[] = [];
const server = setupServer(
  http.get(`${API}/users/me/following`, ({ request }) => {
    followingRequests.push(request);
    return HttpResponse.json([{ user: user('watcher') }]);
  }),
  http.get(`${API}/movies/:id/watching`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([user('watcher')]);
  }),
  // Nobody watching, so no live card: what a live answer maps to is fetchFollowingWatching's to test.
  http.get(`${API}/v3/users/me/following/watching`, ({ request }) => {
    liveRequests.push(request);
    return HttpResponse.json([]);
  }),
  http.get(`${API}/movies/:id/social`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([{ user: user('friend'), watched: { plays: 2, rating: { rating: 9 } } }]);
  }),
  http.get(`${API}/movies/:id/comments/mine`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([comment(3)]);
  }),
  http.get(`${API}/movies/:id/comments/:sort`, ({ request, params }) => {
    seen.push(request);
    return params.sort === 'likes' ? HttpResponse.json([comment(1)]) : HttpResponse.json([], { status: 500 });
  }),
  http.get(`${API}/movies/:id/lists/:type/:sort`, ({ request, params }) => {
    seen.push(request);
    return HttpResponse.json(params.type === 'official' ? [list(10, 'official')] : [list(11, 'personal')]);
  }),
  http.get(`${API}/movies/:id/listed`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([list(20, 'watchlist'), list(21, 'personal', 1), list(22, 'personal', 5)]);
  }),
  http.get(`${API}/movies/:id/related`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([{ title: 'Deadpool 2', year: 2018, ids: { trakt: 2, slug: 'deadpool-2-2018' } }]);
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
  followingRequests.length = 0;
  liveRequests.length = 0;
});
afterAll(() => server.close());

const viewerFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', 'Bearer viewer');
  return fetch(input, { ...init, headers });
};
const client = (signedIn: boolean) =>
  sectionsClient({ anonymous: api({ fetch }), viewer: api({ fetch: viewerFetch }), viewerFetch, signedIn });
const paths = () => seen.map((request) => new URL(request.url).pathname);

describe('sectionsClient', () => {
  describe('logged out', () => {
    it('should only show watching now, without the token or the social call', async () => {
      const tabs = await client(false).activity(movie);
      expect(tabs?.map(({ id }) => id)).toEqual(['watching']);
      expect(paths()).toEqual(['/movies/deadpool-2016/watching']);
      expect(seen.at(0)?.headers.get('authorization')).toBeNull();
      expect(followingRequests).toEqual([]);
    });

    it('should drop a comment tab whose request failed and skip Me', async () => {
      const tabs = await client(false).comments(movie);
      expect(tabs?.map(({ id }) => id)).toEqual(['likes']);
      expect(paths()).not.toContain('/movies/deadpool-2016/comments/mine');
    });
  });

  describe('signed in', () => {
    it('should add the followed members from /social with the token', async () => {
      const tabs = await client(true).activity(movie);
      expect(tabs?.map(({ id }) => id)).toEqual(['watching', 'watched', 'rated']);
      const social = seen.find((request) => request.url.includes('/social'));
      expect(social?.headers.get('authorization')).toBe('Bearer viewer');
      expect(new URL(social?.url ?? '').searchParams.get('limit')).toBe('250');
    });

    it('should pick out the followed members watching now from the whole following list', async () => {
      const [watching] = (await client(true).activity(movie)) ?? [];
      expect(watching?.id === 'watching' && watching.followed.map(({ key }) => key)).toEqual(['watcher']);
      expect(followingRequests.at(0)?.headers.get('authorization')).toBe('Bearer viewer');
      expect(new URL(followingRequests.at(0)?.url ?? '').searchParams.get('limit')).toBe('all');
    });

    it('should pick nobody out when the following list fails', async () => {
      server.use(http.get(`${API}/users/me/following`, () => HttpResponse.json({}, { status: 500 })));
      const [watching] = (await client(true).activity(movie)) ?? [];
      expect(watching?.id === 'watching' && watching.followed).toEqual([]);
    });

    it('should ask once what the followed members watching now are watching, with the token', async () => {
      const [watching] = (await client(true).activity(movie)) ?? [];
      expect(liveRequests.map((request) => new URL(request.url).pathname)).toEqual(['/v3/users/me/following/watching']);
      expect(liveRequests.at(0)?.headers.get('authorization')).toBe('Bearer viewer');
      expect(watching?.id === 'watching' && watching.live).toEqual([]);
    });

    it('should not ask what anyone is watching when no followed member is watching the title', async () => {
      server.use(http.get(`${API}/users/me/following`, () => HttpResponse.json([{ user: user('sean') }])));
      await client(true).activity(movie);
      expect(liveRequests).toEqual([]);
    });

    it('should read English comments by default, a picked language, or every language, but all of Me', async () => {
      const languages = async (language?: string | null) => {
        seen.length = 0;
        await client(true).comments(movie, language);
        return seen
          .map((request) => new URL(request.url))
          .filter(({ pathname }) => pathname.includes('/comments/'))
          .map(({ pathname, searchParams }) => `${pathname.split('/').at(-1)}:${searchParams.get('language')}`)
          .toSorted();
      };
      expect(await languages()).toEqual(['likes:en', 'mine:null', 'newest:en']);
      expect(await languages('pt')).toEqual(['likes:pt', 'mine:null', 'newest:pt']);
      expect(await languages(null)).toEqual(['likes:null', 'mine:null', 'newest:null']);
    });

    it("should read the viewer's own comments into Me", async () => {
      const tabs = await client(true).comments(movie);
      expect(tabs?.map(({ id }) => id)).toEqual(['likes', 'me']);
      expect(tabs?.at(1)?.comments.map(({ id }) => id)).toEqual([3]);
    });

    it("should split the lists into Official, Personal and the viewer's own", async () => {
      const tabs = await client(true).lists(movie);
      expect(tabs?.map(({ id, lists }) => [id, lists.map((list) => list.id)])).toEqual([
        ['official', [10]],
        ['personal', [11]],
        ['me', [22, 21]],
      ]);
    });

    it('should skip Mine signed out', async () => {
      const tabs = await client(false).lists(movie);
      expect(tabs?.map(({ id }) => id)).toEqual(['official', 'personal']);
      expect(seen.some((request) => request.url.includes('/listed'))).toBe(false);
    });

    it('should read up to a hundred official lists so the collection is not cut off', async () => {
      await client(true).lists(movie);
      const official = seen.find((request) => request.url.includes('/lists/official/'));
      expect(new URL(official?.url ?? '').searchParams.get('limit')).toBe('100');
    });
  });

  it('should ask for eighteen related items', async () => {
    const cards = await client(false).related(movie);
    expect(cards?.map(({ href }) => href)).toEqual(['/movies/deadpool-2-2018']);
    const params = new URL(seen.at(0)?.url ?? '').searchParams;
    expect([params.get('limit'), params.get('extended')]).toEqual(['18', 'full']);
  });

  it("should ask for a related card's people by its Trakt id", async () => {
    server.use(
      http.get(`${API}/shows/:id/people`, ({ request, params }) => {
        seen.push(request);
        return HttpResponse.json({
          cast: [{ person: { ids: { trakt: 5, slug: 'bob' }, name: `Bob ${params.id}` }, characters: ['Saul'] }],
        });
      }),
    );
    const card = {
      type: 'show',
      id: 59660,
      href: '/shows/better-call-saul',
      title: 'Better Call Saul',
      released: true,
      subgenres: [],
    } as const;
    expect(await client(false).relatedPeople(card)).toEqual([{ id: 5, name: 'Bob 59660' }]);
  });

  it("should ask for a related card's people once, however often it is shown", async () => {
    const asked: string[] = [];
    server.use(
      http.get(`${API}/movies/:id/people`, ({ params }) => {
        asked.push(String(params.id));
        return HttpResponse.json({
          cast: [{ person: { ids: { trakt: 5, slug: 'bob' }, name: 'Bob' }, characters: [] }],
        });
      }),
    );
    const card = {
      type: 'movie',
      id: 2,
      href: '/movies/deadpool-2-2018',
      title: 'Deadpool 2',
      released: true,
      subgenres: [],
    } as const;
    const sections = client(false);
    const [first, second] = await Promise.all([sections.relatedPeople(card), sections.relatedPeople(card)]);
    expect(await sections.relatedPeople(card)).toEqual(first);
    expect(second).toEqual(first);
    expect(asked).toEqual(['2']);
  });

  it("should ask again for a card's people after a failure", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/movies/:id/people`, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ cast: [{ person: { ids: { trakt: 5, slug: 'bob' }, name: 'Bob' }, characters: [] }] });
      }),
    );
    const card = {
      type: 'movie',
      id: 2,
      href: '/movies/deadpool-2-2018',
      title: 'Deadpool 2',
      released: true,
      subgenres: [],
    } as const;
    const sections = client(false);
    expect(await sections.relatedPeople(card)).toBeNull();
    expect(await sections.relatedPeople(card)).toEqual([{ id: 5, name: 'Bob' }]);
  });

  it("should come back null when a card's people fail", async () => {
    server.use(http.get(`${API}/movies/:id/people`, () => HttpResponse.json({}, { status: 500 })));
    const card = {
      type: 'movie',
      id: 2,
      href: '/movies/deadpool-2-2018',
      title: 'Deadpool 2',
      released: true,
      subgenres: [],
    } as const;
    expect(await client(false).relatedPeople(card)).toBeNull();
  });

  it('should come back null when a section has nothing', async () => {
    server.use(http.get(`${API}/movies/:id/related`, () => HttpResponse.json([])));
    expect(await client(false).related(movie)).toBeNull();
  });

  describe('with nothing related', () => {
    const row = (trakt: number) => ({ title: `Movie ${trakt}`, year: 2020, ids: { trakt, slug: `movie-${trakt}` } });
    const popular = (rows: unknown[]) => {
      server.use(
        http.get(`${API}/movies/:id/related`, () => HttpResponse.json([])),
        http.get(`${API}/movies/popular`, ({ request }) => {
          seen.push(request);
          return HttpResponse.json(rows);
        }),
      );
    };

    it('should fill one row with popular titles in its first genre, without the title itself', async () => {
      popular([2, 1, 3, 4, 5, 6, 7].map(row));
      const cards = await client(false).related(movie, 'action');
      expect(cards?.map(({ id }) => id)).toEqual([2, 3, 4, 5, 6, 7]);
      const params = new URL(seen.at(0)?.url ?? '').searchParams;
      expect([params.get('genres'), params.get('limit'), params.get('extended')]).toEqual(['action', '7', 'full']);
    });

    it('should keep six when the title is not among them', async () => {
      popular([2, 3, 4, 5, 6, 7, 8].map(row));
      expect((await client(false).related(movie, 'action'))?.map(({ id }) => id)).toEqual([2, 3, 4, 5, 6, 7]);
    });

    it('should come back null when the genre has nothing else', async () => {
      popular([row(1)]);
      expect(await client(false).related(movie, 'action')).toBeNull();
    });

    it('should come back null without asking for popular titles when the title has no genre', async () => {
      popular([row(2)]);
      expect(await client(false).related(movie)).toBeNull();
      expect(paths()).toEqual([]);
    });
  });

  it('should keep the related titles and skip popular ones when there are some', async () => {
    await client(false).related(movie, 'action');
    expect(paths()).toEqual(['/movies/deadpool-2016/related']);
  });
  describe('seasons', () => {
    const season: SummaryMedia = {
      type: 'season',
      id: 3950,
      slug: 'breaking-bad',
      season: 1,
      title: 'Breaking Bad: Season 1',
    };
    const base = `${API}/shows/:id/seasons/:season`;
    const record = (request: Request, rows: unknown[]) => {
      seen.push(request);
      return HttpResponse.json(rows);
    };

    it('should show anonymous watching now and never request the nonexistent social or related routes', async () => {
      server.use(http.get(`${base}/watching`, ({ request }) => record(request, [user('watcher')])));
      expect((await client(true).activity(season))?.map(({ id }) => id)).toEqual(['watching']);
      expect(await client(true).related(season)).toBeNull();
      expect(paths()).toEqual(['/shows/breaking-bad/seasons/1/watching']);
      expect(seen.at(0)?.headers.get('authorization')).toBeNull();
    });

    it('should read season comments, own comments and lists from their season paths', async () => {
      server.use(
        http.get(`${base}/comments/mine`, ({ request }) => record(request, [comment(3)])),
        http.get(`${base}/comments/:sort`, ({ request }) => record(request, [comment(1)])),
        http.get(`${base}/lists/:type/:sort`, ({ request }) => record(request, [list(10, 'personal')])),
      );
      expect((await client(true).comments(season))?.map(({ id }) => id)).toEqual(['likes', 'recent', 'me']);
      // The stub answers the official and personal reads alike.
      expect((await client(true).lists(season))?.map(({ lists }) => lists.map(({ id }) => id))).toEqual([[10], [10]]);
      expect(paths().every((path) => path.startsWith('/shows/breaking-bad/seasons/1/'))).toBe(true);
      expect(
        seen
          .filter((request) => request.url.includes('/comments/'))
          .every((request) => request.headers.get('authorization') === 'Bearer viewer'),
      ).toBe(true);
      expect(
        seen
          .filter((request) => request.url.includes('/lists/'))
          .every((request) => !request.headers.has('authorization')),
      ).toBe(true);
    });

    it('should omit malformed off-contract season data instead of rendering it', async () => {
      server.use(
        http.get(`${base}/comments/:sort`, () => HttpResponse.json([])),
        http.get(`${base}/comments/mine`, () => HttpResponse.json([{ id: 'bad' }])),
      );
      expect(await client(true).comments(season, null)).toBeNull();
      expect(await client(true).comments(season)).toEqual([]);
    });
  });
  describe('episodes', () => {
    const episode: SummaryMedia = {
      type: 'episode',
      id: 73482,
      slug: 'breaking-bad',
      season: 1,
      episode: 1,
      title: 'Pilot',
    };
    const base = `${API}/shows/:id/seasons/:season/episodes/:episode`;
    it('should use episode paths and viewer credentials only for viewer data', async () => {
      server.use(
        http.get(`${base}/*`, ({ request }) => {
          seen.push(request);
          const path = new URL(request.url).pathname;
          if (path.endsWith('/watching')) return HttpResponse.json([user('watcher')]);
          if (path.endsWith('/social')) return HttpResponse.json([]);
          if (path.includes('/comments/')) return HttpResponse.json([comment(1)]);
          return HttpResponse.json([list(10, 'personal')]);
        }),
      );
      await client(true).activity(episode);
      await client(true).comments(episode);
      await client(true).lists(episode);
      expect(await client(true).related(episode)).toBeNull();
      expect(paths().every((path) => path.startsWith('/shows/breaking-bad/seasons/1/episodes/1/'))).toBe(true);
      expect(
        seen
          .filter((request) => request.url.includes('/watching') || request.url.includes('/lists/'))
          .every((request) => !request.headers.has('authorization')),
      ).toBe(true);
      expect(
        seen
          .filter(
            (request) =>
              request.url.includes('/social') || request.url.includes('/comments/') || request.url.includes('/listed'),
          )
          .every((request) => request.headers.get('authorization') === 'Bearer viewer'),
      ).toBe(true);
    });
  });

  describe('videos', () => {
    const trailer = {
      title: 'Official Trailer',
      url: 'https://youtube.com/watch?v=HhesaQXLuRY',
      site: 'youtube',
      type: 'trailer',
      size: 1080,
      official: true,
      published_at: '2025-01-01T00:00:00.000Z',
      country: 'us',
      language: 'en',
    };
    const items: readonly [SummaryMedia, string][] = [
      [movie, '/movies/deadpool-2016/videos'],
      [{ type: 'show', id: 1388, slug: 'breaking-bad', title: 'Breaking Bad' }, '/shows/breaking-bad/videos'],
      [
        { type: 'season', id: 3950, slug: 'breaking-bad', season: 1, title: 'Breaking Bad: Season 1' },
        '/shows/breaking-bad/seasons/1/videos',
      ],
      [
        { type: 'episode', id: 73482, slug: 'breaking-bad', season: 1, episode: 1, title: 'Pilot' },
        '/shows/breaking-bad/seasons/1/episodes/1/videos',
      ],
    ];

    it.each(items)('should read the %o videos from its own path without the token', async (media, path) => {
      server.use(
        http.get(`${API}/*`, ({ request }) => {
          seen.push(request);
          return HttpResponse.json([trailer]);
        }),
      );
      const videos = await client(true).videos(media);
      expect(videos?.map(({ image }) => image)).toEqual(['https://i.ytimg.com/vi/HhesaQXLuRY/mqdefault.jpg']);
      expect(paths()).toEqual([path]);
      expect(seen.at(0)?.headers.has('authorization')).toBe(false);
    });

    it('should come back null when there are no videos or they fail', async () => {
      server.use(http.get(`${API}/movies/:id/videos`, () => HttpResponse.json([])));
      expect(await client(false).videos(movie)).toBeNull();
      server.use(http.get(`${API}/movies/:id/videos`, () => HttpResponse.json([], { status: 500 })));
      expect(await client(false).videos(movie)).toBeNull();
    });
  });
});
