import { isHttpError, isRedirect } from '@sveltejs/kit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { workerUnauthorized } from '../api/workerUnauthorized.ts';
import { loadCalendar } from './loadCalendar.ts';

const API = 'https://apiz.trakt.tv';
const NOW = new Date('2026-09-29T12:00:00.000Z');

const show = (trakt: number, country = 'us') => ({
  title: `Show ${trakt}`,
  country,
  network: 'FX',
  ids: { trakt, slug: `show-${trakt}` },
});
const airing = (trakt: number, season: number, first_aired = '2026-09-30T01:00:00.000Z') => ({
  first_aired,
  show: show(trakt),
  episode: { season, number: 1, title: 'Pilot', ids: { trakt: trakt * 100 + season } },
});
const release = (trakt: number) => ({
  released: '2026-09-30',
  movie: { title: `Movie ${trakt}`, year: 2026, ids: { trakt, slug: `movie-${trakt}` } },
});

const seen: Request[] = [];
const hidden = [
  { hidden_at: '2026-01-01T00:00:00.000Z', type: 'show', show: { title: 'Show 2', ids: { trakt: 2 } } },
  { hidden_at: '2026-01-01T00:00:00.000Z', type: 'movie', movie: { title: 'Movie 8', ids: { trakt: 8 } } },
];

const server = setupServer(
  http.get(`${API}/calendars/:target/shows/:start/:days`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([airing(1, 1), airing(1, 0), airing(2, 1)]);
  }),
  http.get(`${API}/calendars/:target/movies/:start/:days`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json([release(7), release(8)]);
  }),
  http.get(`${API}/users/hidden/calendar`, ({ request }) => {
    seen.push(request);
    return HttpResponse.json(hidden, { headers: { 'X-Runtime': '0.01' } });
  }),
);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

type Options = {
  target?: 'all' | 'my';
  slug?: string;
  token?: string | null;
  timeZone?: string;
  languages?: string;
  hideSpecials?: boolean;
  feedToken?: string;
  cookies?: Record<string, string>;
  calendar?: Record<string, unknown>;
  start?: string;
  search?: string;
  /** The token stopped working, so the root layout loaded no settings. */
  stale?: boolean;
};

const load = ({
  target = 'my',
  slug = 'shows-movies',
  token = 'fake-token',
  timeZone = 'UTC',
  languages,
  hideSpecials,
  feedToken,
  cookies = {},
  calendar = {},
  start,
  search = '',
  stale = false,
}: Options) =>
  loadCalendar({
    fetch: globalThis.fetch,
    parent: () =>
      Promise.resolve({
        datePreferences: { timeZone },
        settings: stale
          ? null
          : {
              user: { vip: true },
              account: { token: feedToken },
              browsing: { calendar: { hide_specials: hideSpecials, ...calendar } },
            },
      }),
    url: new URL(`https://og.test/calendars/${target === 'my' ? 'my/' : ''}${slug}${search}`),
    target,
    slug,
    start,
    token,
    cookies: { get: (name) => cookies[name] },
    languages,
    sidenavHidden: false,
    now: NOW,
  });

const shownKeys = (data: Awaited<ReturnType<typeof load>>) =>
  (data.days ?? []).flatMap(({ items }) =>
    items.map((item) =>
      item.type === 'movie' ? `m${item.movie.ids.trakt}` : `${item.show.ids.trakt}s${item.episode.season}`,
    ),
  );

const redirectOf = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (thrown: unknown) => (isRedirect(thrown) ? thrown.location : thrown),
  );

const requestTo = (path: string) => seen.find((request) => new URL(request.url).pathname.startsWith(path));

describe('loadCalendar', () => {
  it.each(['2026-13-45', '2026-13-01', '0000-00-00'])(
    'should load this month for the impossible date %s on public and My calendars',
    async (start) => {
      for (const target of ['all', 'my'] as const) {
        const data = await load({ target, slug: 'movies', token: target === 'my' ? 'fake-token' : null, start });
        expect(data.window.start).toBe('2026-09-01');
        expect(data.window.dates).toHaveLength(30);
        if (target === 'all') {
          expect(shownKeys(data)).toEqual(['m7', 'm8']);
          expect(new URL(requestTo('/calendars/all/movies/')?.url ?? '').pathname).toBe(
            '/calendars/all/movies/2026-08-30/33',
          );
        }
      }
    },
  );

  it('should send supported filters to the API and apply terms locally without removing dates', async () => {
    server.use(http.get(`${API}/users/hidden/calendar`, () => HttpResponse.json([])));
    const data = await load({
      target: 'all',
      slug: 'movies',
      search:
        '?query=Movie%208&genres=+drama,+comedy&ratings=70-100&episode_types=series_premiere&status=ended&years=2000-2010',
    });
    const request = requestTo('/calendars/all/movies/');
    const search = new URL(request?.url ?? '').searchParams;
    expect(search.get('genres')).toBe('drama,comedy');
    expect(search.get('genres_operator')).toBe('and');
    expect(search.get('ratings')).toBe('70-100');
    for (const key of ['query', 'episode_types', 'statuses', 'years']) expect(search.has(key)).toBe(false);
    expect(request?.headers.get('authorization')).toBeNull();
    expect(shownKeys(data)).toEqual(['m8']);
    expect(data.days).toHaveLength(30);
    expect(data.filters.episode_types.values).toEqual([]);
  });

  it('should count the month without filters alongside a filtered one, for the sidebar', async () => {
    server.use(http.get(`${API}/users/hidden/calendar`, () => HttpResponse.json([])));
    const data = await load({ target: 'all', slug: 'movies', search: '?genres=drama' });
    const requests = seen.filter((request) => new URL(request.url).pathname.startsWith('/calendars/all/movies/'));
    expect(requests.map((request) => new URL(request.url).searchParams.get('genres'))).toEqual(['drama', null]);
    expect(data.totals).toEqual({ episodes: 0, movies: 2 });
    expect((await load({ target: 'all', slug: 'movies', token: null })).totals).toBeUndefined();
  });

  it('should send a signed-out viewer with filters in the URL to sign in without calling the API', async () => {
    const data = load({ target: 'all', slug: 'movies', token: null, search: '?genres=drama' });
    expect(await redirectOf(data)).toBe('/signin?redirect_to=%2Fcalendars%2Fmovies%3Fgenres%3Ddrama');
    expect(requestTo('/calendars/all/movies/')).toBeUndefined();
  });

  it("should read the viewer's display choices from their cookies", async () => {
    expect((await load({})).display).toEqual({
      view: 'month',
      artwork: 'poster',
      episodes: 'grouped',
      weekStart: 'sunday',
    });
    const cookies = {
      calendar_view: 'agenda',
      calendar_artwork: 'logo',
      calendar_episodes: 'each',
      calendar_week_start: 'saturday',
    };
    expect((await load({ cookies })).display).toEqual({
      view: 'agenda',
      artwork: 'logo',
      episodes: 'each',
      weekStart: 'saturday',
    });
  });

  it("should start the week where the viewer's locale does until they pick a day", async () => {
    expect((await load({ languages: 'en-GB,en;q=0.9' })).display.weekStart).toBe('monday');
    expect((await load({ languages: 'en-US' })).display.weekStart).toBe('sunday');
    const cookies = { calendar_week_start: 'saturday' };
    expect((await load({ languages: 'en-GB', cookies })).display.weekStart).toBe('saturday');
  });

  it('should use the token for watch now on a public calendar, falling back after a 401', async () => {
    server.use(
      http.get(`${API}/calendars/all/movies/:start/:days`, ({ request }) => {
        seen.push(request);
        return request.headers.has('authorization')
          ? new HttpResponse(null, { status: 401 })
          : HttpResponse.json([release(7)]);
      }),
      http.get(`${API}/watchnow/sources/us`, () => HttpResponse.json([])),
    );
    const data = await load({ target: 'all', slug: 'movies', search: '?watchnow=netflix' });
    const requests = seen.filter((request) => new URL(request.url).pathname.startsWith('/calendars/all/movies/'));
    const filtered = requests.filter((request) => new URL(request.url).searchParams.get('watchnow') === 'netflix');
    expect(filtered.map((request) => request.headers.get('authorization'))).toEqual(['Bearer fake-token', null]);
    expect(data.filters.watchnow).toEqual(['netflix']);
    expect(shownKeys(data)).toEqual(['m7']);
  });

  it("should read the eye menu's calendar cookies and drop unknown options", async () => {
    const data = await load({
      cookies: { 'filter-fade-calendars': 'watched,bogus', 'filter-hide-calendars': 'rated' },
    });

    expect(data.fadeHide).toEqual({ fade: ['watched'], hide: ['rated'] });
  });

  it("should frame a whole month whatever the account's period", async () => {
    const data = await load({
      start: '2026-08-12',
      calendar: { period: 'week', layout: 'grid', start_day: 'monday', image_type: 'poster' },
    });
    expect(data.window.dates).toHaveLength(31);
    expect(data.window.dates.at(0)).toBe('2026-08-01');
    expect(data.display.artwork).toBe('poster');
  });

  it("should take today and the month from the viewer's zone", async () => {
    const data = await load({ timeZone: 'Pacific/Kiritimati', start: '2026-10-31' });
    expect(data.today).toBe('2026-09-30');
    expect(data.window.start).toBe('2026-10-01');
  });

  describe('for My calendars', () => {
    it('should build subscriptions from parent settings without using the OAuth token', async () => {
      const data = await load({ feedToken: 'calendar-token' });
      expect(data.feedUrls['shows-movies']).toBe('https://apiz.trakt.tv/calendars/my/media.ics?slurm=calendar-token');
      expect(data.feedUrls.premieres).toBe(
        'https://apiz.trakt.tv/calendars/my/shows/premieres.ics?slurm=calendar-token',
      );
      expect(seen.some((request) => new URL(request.url).pathname.endsWith('.ics'))).toBe(false);
    });

    it("should leave the viewer's month and hidden list to the browser, making no calendar reads", async () => {
      const data = await load({ search: '?genres=drama', hideSpecials: true });

      expect(seen).toHaveLength(0);
      expect(data.days).toBeNull();
      expect(data.totals).toBeUndefined();
      expect(data.calendar.label).toBe('Shows & Movies');
      expect(data.target).toBe('my');
      expect(data.window.dates).toHaveLength(30);
      expect(data.filters.genres.values).toEqual(['drama']);
      expect(data.preferences.hideSpecials).toBe(true);
    });

    it('should send a signed-out viewer to sign in without calling the API', async () => {
      expect(await redirectOf(load({ token: null }))).toBe('/signin?redirect_to=%2Fcalendars%2Fmy%2Fshows-movies');
      expect(seen).toHaveLength(0);
    });

    it('should bring the query string back from sign in', async () => {
      expect(await redirectOf(load({ token: null, search: '?genres=drama' }))).toBe(
        '/signin?redirect_to=%2Fcalendars%2Fmy%2Fshows-movies%3Fgenres%3Ddrama',
      );
    });

    it('should 404 a calendar OG never had', async () => {
      const thrown = await load({ slug: 'subscriptions' }).catch((e: unknown) => e);
      expect(isHttpError(thrown) && thrown.status).toBe(404);
    });
  });

  it('should use defaults for a signed-out viewer even if parent settings are populated', async () => {
    const data = await load({
      target: 'all',
      slug: 'movies',
      token: null,
      calendar: { period: 'month', image_type: 'none' },
    });
    expect(data.window.dates).toHaveLength(30);
    expect(data.display.artwork).toBe('poster');
  });

  describe('for All calendars', () => {
    it('should read the calendar without the token but still leave out what the viewer hid', async () => {
      const data = await load({ target: 'all', slug: 'movies' });

      const calendar = requestTo('/calendars/all/movies/');
      expect(calendar?.headers.get('authorization')).toBeNull();
      expect(requestTo('/users/hidden/calendar')?.headers.get('authorization')).toBe('Bearer fake-token');
      expect(shownKeys(data)).toEqual(['m7']);
    });

    it('should render an All calendar logged-out for a token that stopped working', async () => {
      server.use(http.get(`${API}/users/hidden/calendar`, () => workerUnauthorized()));
      const data = await load({ target: 'all', slug: 'movies', stale: true });

      expect(requestTo('/calendars/all/movies/')?.headers.get('authorization')).toBeNull();
      expect(shownKeys(data)).toEqual(['m7', 'm8']);
    });

    it('should skip the hidden items when signed out', async () => {
      const data = await load({ target: 'all', slug: 'movies', token: null });

      expect(requestTo('/users/hidden/calendar')).toBeUndefined();
      expect(shownKeys(data)).toEqual(['m7', 'm8']);
    });
  });
});
