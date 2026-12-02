import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { rawApiFetch } from '../api/rawApiFetch.ts';
import { canLookUpPosterTitle, posterTitle } from './posterTitle.ts';

const API = 'https://apiz.trakt.tv';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const fetch = (path: string) => rawApiFetch({ path });

describe('canLookUpPosterTitle', () => {
  it('should look up movie, show and episode art only', () => {
    expect(canLookUpPosterTitle('https://media.trakt.tv/movies/432/thumb/poster.webp')).toBe(true);
    expect(canLookUpPosterTitle('https://media.trakt.tv/episodes/73482/thumb/screenshot.webp')).toBe(true);
    expect(canLookUpPosterTitle('https://media.trakt.tv/seasons/9/thumb/poster.webp')).toBe(false);
    expect(canLookUpPosterTitle(undefined)).toBe(false);
  });
});

describe('posterTitle', () => {
  it('should name a movie by the id in its art', async () => {
    server.use(
      http.get(`${API}/search/trakt/432`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('type')).toBe('movie');
        return HttpResponse.json([{ movie: { title: 'Fight Club' } }]);
      }),
    );

    expect(await posterTitle('https://media.trakt.tv/movies/432/thumb/poster.webp', fetch)).toBe('Fight Club');
  });

  it('should name an episode by its show and number', async () => {
    server.use(
      http.get(`${API}/search/trakt/73483`, () =>
        HttpResponse.json([{ show: { title: 'Breaking Bad' }, episode: { season: 2, number: 1 } }]),
      ),
    );

    expect(await posterTitle('https://media.trakt.tv/episodes/73483/thumb/screenshot.webp', fetch)).toBe(
      'Breaking Bad 2x01',
    );
  });

  it('should look each poster up once', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/search/trakt/1390`, () => {
        calls++;
        return HttpResponse.json([{ show: { title: 'Game of Thrones' } }]);
      }),
    );
    const image = 'https://media.trakt.tv/shows/1390/thumb/poster.webp';

    await posterTitle(image, fetch);
    expect(await posterTitle(image, fetch)).toBe('Game of Thrones');
    expect(calls).toBe(1);
  });

  it('should give no title when the lookup fails', async () => {
    server.use(http.get(`${API}/search/trakt/1`, () => new HttpResponse(null, { status: 500 })));

    expect(await posterTitle('https://media.trakt.tv/movies/1/thumb/poster.webp', fetch)).toBeUndefined();
  });
});
