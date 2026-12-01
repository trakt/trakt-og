import { describe, expect, it, vi } from 'vitest';
import { isOfficialListRead, officialListFetch, withoutOfficialMark } from './officialList.ts';

describe('util: officialList', () => {
  it('should mark the request its fetch sends', async () => {
    const baseFetch = vi.fn<typeof fetch>(() => Promise.resolve(new Response()));

    await officialListFetch(baseFetch)('https://apiz.trakt.tv/lists/29/items/movie', {
      headers: { 'trakt-api-key': 'key' },
    });

    const sent = baseFetch.mock.calls[0]?.[0] as Request;
    expect(isOfficialListRead(sent)).toBe(true);
    expect(sent.headers.get('trakt-api-key')).toBe('key');
  });

  it('should take the mark off before the request goes to the API', () => {
    const marked = new Request('https://apiz.trakt.tv/lists/29/items/movie', {
      headers: { 'x-og-official-list': '1' },
    });

    expect(isOfficialListRead(withoutOfficialMark(marked))).toBe(false);
  });

  it('should leave an unmarked request as it is', () => {
    const request = new Request('https://apiz.trakt.tv/lists/29/items/movie');

    expect(withoutOfficialMark(request)).toBe(request);
  });
});
