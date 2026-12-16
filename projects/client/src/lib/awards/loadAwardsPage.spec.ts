import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { HeaderUser } from '../components/header/HeaderUser.ts';
import { duneAwardRows } from './awardFixtures.ts';
import { loadAwardsPage } from './loadAwardsPage.ts';

const API = 'https://api.trakt.tv';
const movie = {
  title: 'Dune: Part Two',
  year: 2024,
  ids: { trakt: 537449, slug: 'dune-part-two-2024' },
  country: 'us',
};
const requests: Request[] = [];
const server = setupServer(
  http.get(`${API}/movies/:id`, () => HttpResponse.json(movie)),
  http.get(`${API}/movies/:id/awards`, () => HttpResponse.json(duneAwardRows)),
  http.get(`${API}/*`, () => new HttpResponse(null, { status: 404 })),
);
server.events.on('request:start', ({ request }) => void requests.push(request));
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  requests.length = 0;
});
afterAll(() => server.close());

const director: HeaderUser = {
  slug: 'sean',
  firstName: 'Sean',
  displayName: 'Sean',
  avatarUrl: '',
  isVip: false,
  isDirector: true,
  joinedAt: null,
  named: true,
};

const load = (user: HeaderUser | null = director) =>
  loadAwardsPage({
    fetch: globalThis.fetch,
    parent: () =>
      Promise.resolve({
        user,
        settings: null,
        datePreferences: { order: 'ymd', hour24: false, timeZone: 'UTC', weekStartDay: 0 },
      }),
    item: { type: 'movie', id: 'dune-part-two-2024' },
  });

describe('loadAwardsPage', () => {
  it('should group the awards by ceremony under the tiles', async () => {
    const data = await load();
    expect(data.ceremonies.map(({ name, count }) => [name, count])).toEqual([
      ['Academy Awards', 4],
      ['Golden Globes', 1],
    ]);
    expect(data.tiles.map(({ value }) => value)).toEqual(['2', '5', '2', '11']);
  });

  it('should read the awards without the token', async () => {
    await load();
    const awards = requests.find(({ url }) => url.endsWith('/awards'));
    expect(awards?.headers.get('authorization')).toBeNull();
  });

  it('should 404 for anyone but directors, VIPs too, without reading the awards', async () => {
    await expect(load({ ...director, isVip: true, isDirector: false })).rejects.toMatchObject({ status: 404 });
    await expect(load(null)).rejects.toMatchObject({ status: 404 });
    expect(requests.some(({ url }) => url.endsWith('/awards'))).toBe(false);
  });

  it('should be empty when the awards read fails', async () => {
    server.use(http.get(`${API}/movies/:id/awards`, () => new HttpResponse(null, { status: 500 })));
    const data = await load();
    expect([data.ceremonies, data.tiles]).toEqual([[], []]);
  });
});
