import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { rawApiFetch } from '../api/rawApiFetch.ts';
import { listPosterTips } from './listPosterTips.ts';

const API = 'https://apiz.trakt.tv';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const fetch = (path: string) => rawApiFetch({ path });
const art = (path: string) => `https://media.trakt.tv/${path}/thumb/poster.webp`;
const tinyHouse = { title: 'Tiny House Nation', ids: { trakt: 1 } };

describe('listPosterTips', () => {
  it("should name every poster from the list's first items in one lookup", async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/lists/10/items`, ({ request }) => {
        calls++;
        expect(new URL(request.url).searchParams.get('limit')).toBe('3');
        return HttpResponse.json([
          { type: 'movie', movie: { title: 'Fight Club', ids: { trakt: 432 } } },
          { type: 'episode', show: tinyHouse, episode: { season: 3, number: 2, title: '315 Sq. Ft. Aviation House' } },
          { type: 'season', show: tinyHouse, season: { number: 3, ids: { trakt: 107524 } } },
        ]);
      }),
    );
    const images = [art('movies/432'), art('seasons/107524'), art('seasons/107524')];

    expect(await listPosterTips({ id: 10, images }, fetch)).toEqual([
      'Fight Club',
      { show: 'Tiny House Nation', number: '3x02', title: '315 Sq. Ft. Aviation House' },
      { show: 'Tiny House Nation', title: 'Season 3' },
    ]);
    await listPosterTips({ id: 10, images }, fetch);
    expect(calls).toBe(1);
  });

  it("should look movies and shows up by their art when the items don't line up with it", async () => {
    server.use(
      http.get(`${API}/lists/11/items`, () =>
        HttpResponse.json([{ type: 'movie', movie: { title: 'Another Movie', ids: { trakt: 1 } } }]),
      ),
      http.get(`${API}/search/trakt/1390`, () => HttpResponse.json([{ show: { title: 'Game of Thrones' } }])),
    );

    expect(await listPosterTips({ id: 11, images: [art('shows/1390'), art('seasons/9')] }, fetch)).toEqual([
      'Game of Thrones',
      undefined,
    ]);
  });
});
