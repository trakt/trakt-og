import type { LastActivitiesResponse } from '@trakt/api';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { activityCacheStorage } from '../../../../activity/activityCacheStorage.ts';
import { createRecentReads } from '../../../../api/recentReads.ts';
import { boxMath } from '../boxMath.ts';
import { loadAllTimeChart } from './loadAllTimeChart.ts';
import type { HistoryRequest } from './WatchTimeView.ts';

const seen: Request[] = [];
let failing = false;

const server = setupServer(
  http.get('https://api.trakt.tv/users/tester/history', ({ request }) => {
    seen.push(request);
    if (failing) return new HttpResponse(null, { status: 500 });
    return HttpResponse.json([], { headers: { 'X-Pagination-Item-Count': '12' } });
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
  failing = false;
});
afterAll(() => server.close());

const history: HistoryRequest = {
  id: 'tester',
  joinedAt: '2026-09-20T10:00:00.000Z',
  today: boxMath.utcDay('2026-10-05T12:00:00.000Z'),
  perPlay: 30,
  self: false,
  access: 'plain',
};
const spanCount = 3;

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};
const activity = (watchedAt: string) =>
  ({ movies: { watched_at: watchedAt }, episodes: { watched_at: watchedAt } }) as LastActivitiesResponse;
const signedIn: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', 'Bearer viewer-token');
  return globalThis.fetch(input, { ...init, headers });
};

describe('loadAllTimeChart', () => {
  it('should read one count per span and chart them', async () => {
    const chart = await loadAllTimeChart({
      history,
      signedIn,
      activities: vi.fn(),
      memory: createRecentReads(),
    });

    expect(seen).toHaveLength(spanCount);
    expect(chart.bars).toHaveLength(spanCount);
    expect(chart.bars[0]).toMatchObject({ title: 'Sep 20 to Sep 26', plays: '12 plays', time: '~6h' });
  });

  it('should read without the token for a public profile, and with it for one the viewer may see', async () => {
    await loadAllTimeChart({ history, signedIn, activities: vi.fn(), memory: createRecentReads() });
    expect(seen.some((request) => request.headers.has('authorization'))).toBe(false);

    seen.length = 0;
    await loadAllTimeChart({
      history: { ...history, access: 'viewer' },
      signedIn,
      activities: vi.fn(),
      memory: createRecentReads(),
    });
    expect(seen.every((request) => request.headers.has('authorization'))).toBe(true);
  });

  it("should keep someone else's counts in memory, so a second look reads nothing", async () => {
    const recent = createRecentReads();
    await loadAllTimeChart({ history, signedIn, activities: vi.fn(), memory: recent });
    seen.length = 0;

    await loadAllTimeChart({ history, signedIn, activities: vi.fn(), memory: recent });

    expect(seen).toHaveLength(0);
  });

  describe('for your own profile', () => {
    const own = { ...history, self: true, access: 'viewer' } as const;

    it('should reuse the saved counts until your plays move', async () => {
      const storage = memory();
      const cache = { storage: activityCacheStorage(storage) };
      const load = (watchedAt: string) =>
        loadAllTimeChart({
          history: own,
          signedIn,
          activities: () => Promise.resolve(activity(watchedAt)),
          cache,
        });

      await load('2026-10-01T00:00:00.000Z');
      expect(seen).toHaveLength(spanCount);

      await load('2026-10-01T00:00:00.000Z');
      expect(seen).toHaveLength(spanCount);

      await load('2026-10-04T00:00:00.000Z');
      expect(seen).toHaveLength(spanCount * 2);
    });

    it('should save nothing when a span fails', async () => {
      const storage = memory();
      failing = true;

      await expect(
        loadAllTimeChart({
          history: own,
          signedIn,
          activities: () => Promise.resolve(activity('2026-10-01T00:00:00.000Z')),
          cache: { storage: activityCacheStorage(storage) },
        }),
      ).rejects.toThrow();
      expect(storage.getItem('og-activity')).toBeNull();
    });
  });
});
