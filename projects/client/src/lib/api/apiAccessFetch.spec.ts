import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiAccessFetch } from './apiAccessFetch.ts';
import { apiEnvironment } from './apiEnvironment.ts';
import { rateLimitPause } from './rateLimitPause.ts';

const environment = vi.hoisted(() => ({ browser: false }));
const mode = vi.hoisted(() => ({ PUBLIC_TRAKT_API: 'standard' }));
vi.mock('$app/env', () => environment);
vi.mock('$app/env/public', () => mode);

const answer = (status: number) => vi.fn(() => Promise.resolve(new Response(null, { status })));
const api = apiEnvironment();

afterEach(() => {
  mode.PUBLIC_TRAKT_API = 'standard';
  environment.browser = false;
  rateLimitPause.start('0', 0);
});

describe('apiAccessFetch', () => {
  describe('on standard', () => {
    it('should refuse an Official-only route without a request', async () => {
      const fetch = answer(200);

      const response = await apiAccessFetch({ fetch })(`${api}/v3/users/me/lists`);

      expect(response.status).toBe(403);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('should send every other route', async () => {
      const fetch = answer(200);

      const response = await apiAccessFetch({ fetch })(`${api}/movies/x`);

      expect(response.status).toBe(200);
      expect(fetch).toHaveBeenCalledOnce();
    });
  });

  describe('in the browser, after a 429', () => {
    it('should answer 429 itself until Retry-After runs out', async () => {
      environment.browser = true;
      const access = apiAccessFetch({
        fetch: () => Promise.resolve(new Response(null, { status: 429, headers: { 'retry-after': '120' } })),
      });
      await access(`${api}/sync/last_activities`);
      const fetch = answer(200);

      const held = await apiAccessFetch({ fetch })(`${api}/movies/x`);

      expect(held.status).toBe(429);
      expect(Number(held.headers.get('retry-after'))).toBeGreaterThan(100);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe('on production', () => {
    it('should send Official-only routes, for the API to answer', async () => {
      mode.PUBLIC_TRAKT_API = 'production';
      const fetch = answer(200);

      await apiAccessFetch({ fetch })(`${api}/watchnow/sources/us`);

      expect(fetch).toHaveBeenCalledOnce();
    });
  });

  describe('in the browser', () => {
    it('should hold requests after a 429 on production too', async () => {
      mode.PUBLIC_TRAKT_API = 'production';
      environment.browser = true;
      await apiAccessFetch({ fetch: answer(429) })(`${api}/movies/x`);
      const fetch = answer(200);

      const response = await apiAccessFetch({ fetch })(`${api}/movies/y`);

      expect(response.status).toBe(429);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('should pause after three requests throw, and rethrow each', async () => {
      environment.browser = true;
      const blocked = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
      const access = apiAccessFetch({ fetch: blocked });

      for (const path of ['a', 'b', 'c']) await expect(access(`${api}/movies/${path}`)).rejects.toThrow(TypeError);
      const held = await access(`${api}/movies/d`);

      expect(held.status).toBe(429);
      expect(blocked).toHaveBeenCalledTimes(3);
    });

    it('should not pause when an answer comes between the throws', async () => {
      environment.browser = true;
      const replies = [new TypeError('x'), new TypeError('x'), new Response('ok'), new TypeError('x')];
      const access = apiAccessFetch({
        fetch: () => {
          const reply = replies.shift();
          return reply instanceof Response ? Promise.resolve(reply) : Promise.reject(reply);
        },
      });

      for (const path of ['a', 'b', 'c', 'd']) await access(`${api}/movies/${path}`).catch(() => undefined);

      expect(rateLimitPause.remaining()).toBe(0);
    });

    it('should share one request between identical GETs in flight', async () => {
      environment.browser = true;
      const fetch = vi.fn(() => Promise.resolve(new Response('body')));
      const access = apiAccessFetch({ fetch });
      const init = { headers: { Authorization: 'Bearer a' } };

      const [first, second] = await Promise.all([access(`${api}/movies/x`, init), access(`${api}/movies/x`, init)]);

      expect(fetch).toHaveBeenCalledOnce();
      expect(await first.text()).toBe('body');
      expect(await second.text()).toBe('body');
    });

    it('should not share GETs with another token, another URL, or after the first finished', async () => {
      environment.browser = true;
      const fetch = vi.fn(() => Promise.resolve(new Response('body')));
      const access = apiAccessFetch({ fetch });

      await Promise.all([
        access(`${api}/movies/x`, { headers: { Authorization: 'Bearer a' } }),
        access(`${api}/movies/x`, { headers: { Authorization: 'Bearer b' } }),
        access(`${api}/movies/y`, { headers: { Authorization: 'Bearer a' } }),
      ]);
      await access(`${api}/movies/x`, { headers: { Authorization: 'Bearer a' } });

      expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('should never share writes', async () => {
      environment.browser = true;
      const fetch = vi.fn(() => Promise.resolve(new Response('body')));
      const access = apiAccessFetch({ fetch });

      await Promise.all([
        access(`${api}/sync/watchlist`, { method: 'POST' }),
        access(`${api}/sync/watchlist`, { method: 'POST' }),
      ]);

      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });
});
