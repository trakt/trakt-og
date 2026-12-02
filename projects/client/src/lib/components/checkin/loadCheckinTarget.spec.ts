import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { rawApiFetch } from '../../api/rawApiFetch.ts';
import { loadCheckinTarget } from './loadCheckinTarget.ts';

const API = 'https://apiz.trakt.tv';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const fetch = (path: string) => rawApiFetch({ path });

describe('loadCheckinTarget', () => {
  it('should build a movie target with its full title and fanart', async () => {
    server.use(
      http.get(`${API}/search/trakt/432`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('type')).toBe('movie');
        return HttpResponse.json([
          {
            movie: { ids: { trakt: 432 }, title: 'Fight Club', year: 1999, released: '1999-10-15', runtime: 139 },
          },
        ]);
      }),
    );

    expect(await loadCheckinTarget({ type: 'movie', id: 432, fetch })).toEqual({
      type: 'movie',
      id: 432,
      fullTitle: 'Fight Club (1999)',
      topTitle: 'Fight Club',
      year: 1999,
      released: '1999-10-15',
      runtime: 139,
      fanart: 'https://media.trakt.tv/movies/432/full/fanart.webp',
    });
  });

  it('should build an episode target from its show', async () => {
    server.use(
      http.get(`${API}/search/trakt/73482`, () =>
        HttpResponse.json([
          {
            show: { ids: { trakt: 1388 }, title: 'Breaking Bad', year: 2008, runtime: 47 },
            episode: {
              season: 1,
              number: 1,
              title: 'Pilot',
              first_aired: '2008-01-21T02:00:00.000Z',
            },
          },
        ]),
      ),
    );

    expect(await loadCheckinTarget({ type: 'episode', id: 73482, fetch })).toEqual({
      type: 'episode',
      id: 73482,
      fullTitle: 'Breaking Bad 1x01 "Pilot"',
      runtime: 47,
      topTitle: 'Breaking Bad',
      year: 2008,
      fanart: 'https://media.trakt.tv/shows/1388/full/fanart.webp',
      episode: {
        number: '1x01',
        title: 'Pilot',
        firstAired: '2008-01-21T02:00:00.000Z',
        type: { text: 'Series Premiere', kind: 'series-premiere' },
        screenshot: 'https://media.trakt.tv/episodes/73482/full/screenshot.webp',
      },
    });
  });

  it('should give up when the item is missing', async () => {
    server.use(http.get(`${API}/search/trakt/1`, () => HttpResponse.json([])));

    expect(await loadCheckinTarget({ type: 'movie', id: 1, fetch })).toBeNull();
  });
});
