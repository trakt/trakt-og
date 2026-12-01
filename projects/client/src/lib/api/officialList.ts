const OFFICIAL_LIST_HEADER = 'x-og-official-list';

/**
 * `baseFetch` for reading an official list's items by id, which the cache can't tell from a member's list by path.
 * Official lists are Trakt's, so a signed-in viewer's read may come from the cache (`cachedApiRead`) like a visitor's.
 */
export const officialListFetch =
  (baseFetch: typeof fetch): typeof fetch =>
  (input, init) => {
    const request = new Request(input, init);
    request.headers.set(OFFICIAL_LIST_HEADER, '1');
    return baseFetch(request);
  };

export const isOfficialListRead = (request: Request): boolean => request.headers.has(OFFICIAL_LIST_HEADER);

/** `request` without the mark, which is only for og's own cache decision and never goes to the API. */
export function withoutOfficialMark(request: Request): Request {
  if (!isOfficialListRead(request)) return request;

  const headers = new Headers(request.headers);
  headers.delete(OFFICIAL_LIST_HEADER);
  return new Request(request, { headers });
}
