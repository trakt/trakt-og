import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fetchSentiment } from './fetchSentiment.ts';

const API = 'https://apiz.trakt.tv';
const SENTIMENT = `${API}/v3/media/movie/whalefall-2026/info/0/version/2`;
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const read = (token: string | null) =>
  fetchSentiment({ fetch: (...args) => fetch(...args), token, type: 'movie', id: 'whalefall-2026' });
const body = {
  sentiment: { overall: 'mixed', score: 0.8, keywords: { pros: ['Gripping'], cons: ['Formulaic'] } },
  aspect: {
    pros: [{ theme: 'Compelling lead performance', confidence: 0.8 }],
    cons: [{ theme: 'Repetitive plot elements', confidence: 0.65 }],
  },
};

describe('fetchSentiment', () => {
  it("should map the sentiment, sent with the viewer's token", async () => {
    let bearer: string | null = null;
    server.use(
      http.get(SENTIMENT, ({ request }) => {
        bearer = request.headers.get('authorization');
        return HttpResponse.json(body);
      }),
    );
    expect(await read('token')).toEqual({
      verdict: 'mixed',
      pros: ['Compelling lead performance.'],
      cons: ['Repetitive plot elements.'],
      analysis: null,
      highlight: null,
    });
    expect(bearer).toBe('Bearer token');
  });

  it('should have none for a guest, without asking', async () => {
    let asked = false;
    server.use(
      http.get(SENTIMENT, () => {
        asked = true;
        return HttpResponse.json(body);
      }),
    );
    expect(await read(null)).toBeNull();
    expect(asked).toBe(false);
  });

  it('should have none when the API has none or answers with something else', async () => {
    server.use(http.get(SENTIMENT, () => new HttpResponse('No info found', { status: 404 })));
    expect(await read('token')).toBeNull();
    server.use(http.get(SENTIMENT, () => HttpResponse.json({ sentiment: 'nope' })));
    expect(await read('token')).toBeNull();
  });
});
