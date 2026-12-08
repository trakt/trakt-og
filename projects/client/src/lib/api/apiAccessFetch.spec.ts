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

  describe('on standard in the browser, after a 429', () => {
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

    it('should not hold requests after a 429 in the browser', async () => {
      mode.PUBLIC_TRAKT_API = 'production';
      environment.browser = true;
      await apiAccessFetch({ fetch: answer(429) })(`${api}/movies/x`);
      const fetch = answer(200);

      const response = await apiAccessFetch({ fetch })(`${api}/movies/y`);

      expect(response.status).toBe(200);
      expect(fetch).toHaveBeenCalledOnce();
    });
  });
});
