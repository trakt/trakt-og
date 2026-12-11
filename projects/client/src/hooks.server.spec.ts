import { readFileSync } from 'node:fs';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { isHttpError } from '@sveltejs/kit';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { handle, handleFetch } from './hooks.server.ts';
import { isApiRateLimited } from './lib/api/isApiRateLimited.ts';
import { m } from './lib/paraglide/messages.js';
import { load } from './routes/+layout.server.ts';
import { waited } from './test/cloudflareWorkers.ts';

const APP_HTML = readFileSync(new URL('./app.html', import.meta.url), 'utf8');

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

type Handle = Parameters<typeof handle>[0];

const pageEvent = (cookie: string | undefined) =>
  ({
    cookies: { get: (name: string) => (name === 'og-auth' ? cookie : undefined) },
    locals: {},
    url: new URL('https://og.trakt.tv/shows/trending'),
    route: { id: '/shows/[chart=chart]/[[period]]' },
    params: { chart: 'trending' },
    request: new Request('https://og.trakt.tv/shows/trending'),
    untrack: <T>(fn: () => T) => fn(),
  }) as unknown as Handle['event'];

const layoutLoad = (event: Handle['event']) =>
  load({ ...event, fetch: (...args) => globalThis.fetch(...args) } as Parameters<typeof load>[0]);

const authCookie = (expiresAt: number) => JSON.stringify({ token: 'viewer-token', expiresAt });

/** A page request through the hook: the root layout loads, then the app shell renders. */
async function shell(cookie: string | undefined) {
  const resolve: Handle['resolve'] = async (resolved, options) => {
    await layoutLoad(resolved);
    const html = await options?.transformPageChunk?.({ html: APP_HTML, done: true });
    return new Response(html);
  };

  const response = await handle({ event: pageEvent(cookie), resolve });
  return response.text();
}

const render = async (cookie: string | undefined) => /<html[^>]*>/.exec(await shell(cookie))?.at(0);

/** The root layout's data for a page request through the hook. */
async function session(cookie: string | undefined) {
  const loaded: Awaited<ReturnType<typeof load>>[] = [];
  const resolve: Handle['resolve'] = async (resolved) => {
    loaded.push(await layoutLoad(resolved));
    return new Response();
  };

  await handle({ event: pageEvent(cookie), resolve });
  return loaded.at(0);
}

const darkKnight = (value: string) =>
  server.use(
    http.get('https://api.trakt.tv/users/settings', () =>
      HttpResponse.json({
        user: {
          username: 'og_tester',
          name: 'OG Tester',
          vip: false,
          ids: { slug: 'og_tester' },
          images: { avatar: { full: '' } },
        },
        browsing: { dark_knight: value },
      }),
    ),
  );

describe('hooks: theme', () => {
  it('should serve the saved Dark Knight theme in the first response', async () => {
    darkKnight('true');
    expect(await render('viewer-token')).toBe('<html lang="en" data-theme="dark">');
    darkKnight('auto');
    expect(await render('viewer-token')).toBe('<html lang="en" data-theme="system">');
    darkKnight('false');
    expect(await render('viewer-token')).toBe('<html lang="en" data-theme="light">');
  });

  it('should read the token from a cookie that stores its expiry', async () => {
    darkKnight('false');
    expect(await render(authCookie(Date.now() + 60_000))).toBe('<html lang="en" data-theme="light">');
  });

  it('should serve Dark Knight, the default, when logged out or the token is refused', async () => {
    expect(await render(undefined)).toBe('<html lang="en" data-theme="dark">');
    server.use(http.get('https://api.trakt.tv/users/settings', () => new HttpResponse(null, { status: 401 })));
    expect(await render('stale-token')).toBe('<html lang="en" data-theme="dark">');
  });
});

describe('hooks: language', () => {
  const visitIn = async ({
    language,
    category,
    cookie,
    path = '/shows/trending',
  }: {
    language: string;
    category?: string;
    cookie?: string;
    path?: string;
  }) => {
    const headers = { 'accept-language': language, ...(cookie && { cookie }) };
    const request = new Request(`https://og.trakt.tv${path}`, { headers });
    if (category) Object.defineProperty(request, 'cf', { value: { verifiedBotCategory: category } });
    const resolve: Handle['resolve'] = async (_, options) => {
      const html = await options?.transformPageChunk?.({ html: APP_HTML, done: true });
      return new Response(`${html}${m.footer_about()}`);
    };
    const html = await (await handle({ event: { ...pageEvent(undefined), request }, resolve })).text();
    return { lang: /<html lang="([^"]+)"/.exec(html)?.at(1), about: html.split('</html>').at(-1)?.trim() };
  };

  it("should render in the browser's language", async () => {
    expect(await visitIn({ language: 'de-AT,de;q=0.9,en;q=0.8' })).toEqual({ lang: 'de-DE', about: 'Über uns' });
  });

  it("should render in the language picked in settings over the browser's", async () => {
    expect(await visitIn({ language: 'de-DE', cookie: 'og-one-click=%7B%7D; og-locale=fr-FR' })).toEqual({
      lang: 'fr-FR',
      about: 'À propos',
    });
  });

  it('should render in the language just picked, even with the old cookie', async () => {
    const visit = { language: 'de-DE', cookie: 'og-locale=fr-FR' };
    expect(await visitIn({ ...visit, path: '/shows/trending?og-locale=ja-JP' })).toEqual({
      lang: 'ja-JP',
      about: 'Traktについて',
    });
    expect(await visitIn({ ...visit, path: '/shows/trending?og-locale=auto' })).toEqual({
      lang: 'de-DE',
      about: 'Über uns',
    });
  });

  it("should ignore a picked language og doesn't have", async () => {
    expect(await visitIn({ language: 'de-DE', cookie: 'og-locale=xx-XX' })).toEqual({
      lang: 'de-DE',
      about: 'Über uns',
    });
  });

  it("should render English when og doesn't have the browser's language", async () => {
    expect(await visitIn({ language: 'ko-KR' })).toEqual({ lang: 'en', about: 'About' });
  });

  it('should render English for a search engine, whatever it asks for', async () => {
    expect(await visitIn({ language: 'de-DE', category: 'Search Engine Crawler' })).toEqual({
      lang: 'en',
      about: 'About',
    });
  });
});

describe('hooks: link preloading', () => {
  const preload = async (cookie: string | undefined) =>
    /data-sveltekit-preload-data="([^"]*)"/.exec(await shell(cookie))?.at(1);

  it("should preload a signed-in viewer's links on tap", async () => {
    darkKnight('true');
    expect(await preload(authCookie(Date.now() + 60_000))).toBe('tap');
  });

  it("should never preload a guest's links, which send them to sign in", async () => {
    expect(await preload(undefined)).toBe('off');
  });
});

describe('hooks: auth cookie', () => {
  it('should render signed in for a live token', async () => {
    darkKnight('true');
    const data = await session(authCookie(Date.now() + 60_000));
    expect(data?.hasSession).toBe(true);
    expect(data?.tokenExpired).toBe(false);
    expect(data?.user?.slug).toBe('og_tester');
  });

  it('should keep a session for an expired token without sending it to the API', async () => {
    const requests: Request[] = [];
    server.use(
      http.all('*', ({ request }) => {
        requests.push(request);
        return new HttpResponse(null, { status: 401 });
      }),
    );

    const data = await session(authCookie(Date.now() - 1));
    expect(data?.hasSession).toBe(true);
    expect(data?.tokenExpired).toBe(true);
    expect(data?.user).toBeNull();
    expect(requests.filter((request) => request.headers.has('authorization'))).toEqual([]);
  });

  it('should keep reading a cookie that holds a bare token', async () => {
    darkKnight('true');
    const data = await session('viewer-token');
    expect(data?.tokenExpired).toBe(false);
    expect(data?.user?.slug).toBe('og_tester');
  });

  it('should have no session without the cookie', async () => {
    const data = await session(undefined);
    expect(data?.hasSession).toBe(false);
    expect(data?.tokenExpired).toBe(false);
  });
});

describe('hooks: crawl headers', () => {
  const crawl = async ({ href, userAgent, cookie }: { href: string; userAgent: string; cookie?: string }) => {
    const request = new Request(href, { headers: { 'user-agent': userAgent } });
    const event = { ...pageEvent(cookie), url: new URL(href), request };
    const resolve: Handle['resolve'] = async () =>
      new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    const response = await handle({ event, resolve });
    return { locals: event.locals, headers: response.headers };
  };

  it('should flag a link-preview bot and keep its signed-out page for two minutes', async () => {
    const { locals, headers } = await crawl({
      href: 'https://og.trakt.tv/movies/tron-1982',
      userAgent: 'Discordbot/2.0',
    });
    expect(locals.crawler).toEqual({ verified: false, bot: true, headOnly: true });
    expect(headers.get('cache-control')).toBe('private, max-age=120');
    expect(headers.get('vary')).toBe('Cookie');
    expect(headers.get('x-robots-tag')).toBeNull();
  });

  it('should never store a page rendered for a session', async () => {
    const cookie = authCookie(Date.now() + 60_000);
    const { headers } = await crawl({
      href: 'https://og.trakt.tv/movies/tron-1982',
      userAgent: 'Discordbot/2.0',
      cookie,
    });
    expect(headers.get('cache-control')).toBe('no-store');
  });

  it('should keep a preview host out of the index', async () => {
    const { headers } = await crawl({ href: 'http://localhost:5173/movies/tron-1982', userAgent: 'Googlebot/2.1' });
    expect(headers.get('x-robots-tag')).toBe('noindex');
  });
});

describe('hooks: link previews', () => {
  const visit = async ({ routeId, userAgent, category }: { routeId: string; userAgent: string; category?: string }) => {
    const request = new Request('https://og.trakt.tv/shows/trending', { headers: { 'user-agent': userAgent } });
    if (category) Object.defineProperty(request, 'cf', { value: { verifiedBotCategory: category } });
    const event = { ...pageEvent(undefined), request, route: { id: routeId as Handle['event']['route']['id'] } };
    const resolve = vi.fn<Handle['resolve']>(
      async () => new Response('<html>the page</html>', { headers: { 'content-type': 'text/html' } }),
    );
    const response = await handle({ event, resolve });
    return { resolved: resolve.mock.calls.length > 0, html: await response.text() };
  };

  it('should give a bot claiming to be a link preview the head alone', async () => {
    const { resolved, html } = await visit({ routeId: '/shows/[chart=chart]/[[period]]', userAgent: 'Twitterbot/1.0' });

    expect(resolved).toBe(false);
    expect(html).toContain('<meta property="og:site_name" content="Trakt OG Redux" />');
    expect(html).toContain('<body></body>');
  });

  it("should give Cloudflare's verified link previews the head alone too", async () => {
    const { resolved } = await visit({
      routeId: '/shows/[chart=chart]/[[period]]',
      userAgent: 'Slackbot-LinkExpanding 1.0',
      category: 'Page Preview',
    });

    expect(resolved).toBe(false);
  });

  it('should give a verified search engine the whole page', async () => {
    const { resolved, html } = await visit({
      routeId: '/shows/[chart=chart]/[[period]]',
      userAgent: 'Googlebot/2.1',
      category: 'Search Engine Crawler',
    });

    expect(resolved).toBe(true);
    expect(html).toBe('<html>the page</html>');
  });

  it("should let a bot fetch a preview's art", async () => {
    const { resolved } = await visit({ routeId: '/api/art/[...path]', userAgent: 'Twitterbot/1.0' });

    expect(resolved).toBe(true);
  });
});

describe('hooks: rate limits', () => {
  type FetchEvent = Parameters<typeof handleFetch>[0];
  const rateLimited = () => new HttpResponse('error code: 1015', { status: 429, headers: { 'retry-after': '299' } });
  const serverFetch = async (input: RequestInfo | URL, init?: RequestInit) =>
    handleFetch({
      event: pageEvent(undefined),
      request: new Request(input, init),
      fetch: (...args: Parameters<typeof globalThis.fetch>) => globalThis.fetch(...args),
    } as unknown as FetchEvent);

  it('should throw a rate-limited API read with how long to wait', async () => {
    server.use(http.get('https://api.trakt.tv/users/me', rateLimited));

    const failure: unknown = await serverFetch('https://api.trakt.tv/users/me').catch((cause: unknown) => cause);

    expect(isApiRateLimited(failure)).toBe(true);
    expect(isHttpError(failure) && failure.body.message).toBe(
      "Trakt's API is rate limiting your requests. Try again in 5 minutes.",
    );
  });

  it('should hand back a rate-limited write, which its caller retries', async () => {
    server.use(http.post('https://api.trakt.tv/sync/history', rateLimited));

    expect((await serverFetch('https://api.trakt.tv/sync/history', { method: 'POST' })).status).toBe(429);
  });

  it('should keep the session signed in when the settings read is rate limited', async () => {
    server.use(http.get('https://api.trakt.tv/users/settings', rateLimited));
    const resolve: Handle['resolve'] = async (resolved) => {
      const data = await load({ ...resolved, fetch: serverFetch } as Parameters<typeof load>[0]);
      expect(data).toMatchObject({ hasSession: true, rateLimited: true, user: null });
      return new Response();
    };

    await handle({ event: pageEvent(authCookie(Date.now() + 60_000)), resolve });
  });
});

describe('hooks: shared API reads', () => {
  type FetchEvent = Parameters<typeof handleFetch>[0];

  /** Page events in one data center, sharing its cache. */
  function dataCenter() {
    const kept = new Map<string, Response>();
    waited.length = 0;
    const cache = {
      match: (key: string) => Promise.resolve(kept.get(key)?.clone()),
      put: (key: string, response: Response) => Promise.resolve(void kept.set(key, response)),
    };
    vi.stubGlobal('caches', { default: cache });
    const event = (token: string | null) => ({
      locals: { token, tokenExpired: false },
      url: new URL('https://og.trakt.tv/movies/trending'),
    });
    return { event, writes: waited };
  }

  const serverFetch = async (event: unknown, url: string, init?: RequestInit) =>
    handleFetch({
      event,
      request: new Request(url, init),
      fetch: (...args: Parameters<typeof globalThis.fetch>) => globalThis.fetch(...args),
    } as unknown as FetchEvent);

  const trending = () => {
    const sent: (string | null)[] = [];
    server.use(
      http.get('https://api.trakt.tv/movies/trending', ({ request }) => {
        sent.push(request.headers.get('authorization'));
        return HttpResponse.json([{ title: 'Tron' }], {
          headers: { 'cache-control': 'public, max-age=600', 'x-pagination-item-count': '158' },
        });
      }),
    );
    return sent;
  };

  it('should read a public API route once for every viewer in the data center', async () => {
    const sent = trending();
    const { event, writes } = dataCenter();

    await serverFetch(event(null), 'https://api.trakt.tv/movies/trending');
    await Promise.all(writes);
    const hit = await serverFetch(event('viewer-token'), 'https://api.trakt.tv/movies/trending');

    expect(sent).toHaveLength(1);
    expect(hit.headers.get('x-pagination-item-count')).toBe('158');
  });

  it("should send a read with the viewer's token to the API every time", async () => {
    const sent = trending();
    const { event, writes } = dataCenter();
    const signed = { headers: { authorization: 'Bearer viewer-token' } };

    await serverFetch(event('viewer-token'), 'https://api.trakt.tv/movies/trending', signed);
    await Promise.all(writes);
    await serverFetch(event('viewer-token'), 'https://api.trakt.tv/movies/trending', signed);

    expect(sent).toEqual(['Bearer viewer-token', 'Bearer viewer-token']);
    expect(writes).toHaveLength(0);
  });
});
