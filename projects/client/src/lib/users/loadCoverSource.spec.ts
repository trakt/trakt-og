import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { rawApiFetch } from '../api/rawApiFetch.ts';
import { loadCoverSource } from './loadCoverSource.ts';

const API = 'https://apiz.trakt.tv';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const fetch = (path: string) => rawApiFetch({ path });
const breakingBad = { ids: { trakt: 1388, slug: 'breaking-bad' }, title: 'Breaking Bad', year: 2008 };

describe('loadCoverSource', () => {
  it('should name a movie with its year', async () => {
    server.use(
      http.get(`${API}/search/trakt/432`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('type')).toBe('movie');
        const movie = { ids: { trakt: 432, slug: 'fight-club-1999' }, title: 'Fight Club', year: 1999 };
        return HttpResponse.json([{ movie }]);
      }),
    );

    expect(await loadCoverSource({ type: 'movie', id: 432, fetch })).toEqual([
      { title: 'Fight Club', href: '/movies/fight-club-1999' },
      { title: '1999' },
    ]);
  });

  it('should name a show with its year', async () => {
    server.use(http.get(`${API}/search/trakt/1388`, () => HttpResponse.json([{ show: breakingBad }])));

    expect(await loadCoverSource({ type: 'show', id: 1388, fetch })).toEqual([
      { title: 'Breaking Bad', href: '/shows/breaking-bad' },
      { title: '2008' },
    ]);
  });

  it('should name an episode by its show and number, without a year', async () => {
    server.use(
      http.get(`${API}/search/trakt/73483`, () =>
        HttpResponse.json([{ show: breakingBad, episode: { season: 2, number: 1, title: 'Seven Thirty-Seven' } }]),
      ),
    );

    expect(await loadCoverSource({ type: 'episode', id: 73483, fetch })).toEqual([
      { title: 'Breaking Bad', href: '/shows/breaking-bad' },
      { title: '2x01', href: '/shows/breaking-bad/seasons/2/episodes/1' },
    ]);
  });

  it('should give up when the item is missing', async () => {
    server.use(http.get(`${API}/search/trakt/1`, () => HttpResponse.json([])));

    expect(await loadCoverSource({ type: 'movie', id: 1, fetch })).toBeNull();
  });
});
