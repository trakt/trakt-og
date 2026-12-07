import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fetchOfficialListSummary } from './fetchOfficialListSummary.ts';

const API = 'https://apiz.trakt.tv';
const SLUG = '1001-movies-you-must-see-before-you-die';
const seen: URL[] = [];

const official = {
  name: '1001 Movies You Must See Before You Die',
  description: '',
  privacy: 'public',
  share_link: '',
  type: 'official',
  display_numbers: true,
  allow_comments: true,
  sort_by: 'rank',
  sort_how: 'asc',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  item_count: 1001,
  comment_count: 0,
  likes: 0,
  ids: { trakt: 37675689, slug: SLUG },
  user: { username: 'Trakt', private: false, ids: { slug: null } },
};

const server = setupServer(
  http.get(`${API}/lists/:id`, ({ request, params }) => {
    seen.push(new URL(request.url));
    return [SLUG, '37675689'].includes(String(params.id))
      ? HttpResponse.json(official)
      : new HttpResponse(null, { status: 204 });
  }),
);
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  seen.length = 0;
});
afterAll(() => server.close());

const read = (id: string) => fetchOfficialListSummary({ fetch, id });

describe('fetchOfficialListSummary', () => {
  it('should read an official list by its slug in one call', async () => {
    const found = await read(SLUG);

    expect(found?.status === 200 && found.body.ids.trakt).toBe(37675689);
    expect(seen.map(({ pathname }) => pathname)).toEqual([`/lists/${SLUG}`]);
  });

  it('should read an official list by its Trakt id', async () => {
    const found = await read('37675689');

    expect(found?.status === 200 && found.body.type).toBe('official');
    expect(seen).toHaveLength(1);
  });

  it('should pass the images query through', async () => {
    await fetchOfficialListSummary({ fetch, id: SLUG, query: { extended: 'images' } });

    expect(seen.at(0)?.searchParams.get('extended')).toBe('images');
  });

  it('should pass a missing list through', async () => {
    expect((await read('missing'))?.status).toBe(204);
    expect(seen).toHaveLength(1);
  });
});
