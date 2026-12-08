import { browser } from '$app/env';
import { isStandardApi } from './isStandardApi.ts';
import { officialOnlyPath } from './officialOnlyPath.ts';
import { rateLimitPause } from './rateLimitPause.ts';

type ApiAccessFetchParams = {
  fetch: typeof globalThis.fetch;
};

const rateLimited = (seconds: number) =>
  new Response('Too Many Requests', { status: 429, headers: { 'retry-after': String(seconds) } });

const refused = () =>
  new Response('Forbidden', {
    status: 403,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });

const pathnameOf = (input: RequestInfo | URL) => new URL(input instanceof Request ? input.url : input).pathname;

/**
 * `fetch`, aware of what the client ID may call. On `standard`, an Official-only route gets the API's 403 here,
 * without a request, so it doesn't spend the lower rate limit, and after a 429 the browser answers 429 itself until
 * `Retry-After` runs out (`rateLimitPause`).
 */
export function apiAccessFetch({ fetch }: ApiAccessFetchParams): typeof globalThis.fetch {
  const standard = isStandardApi();

  return async (input, init) => {
    const officialOnly = officialOnlyPath(pathnameOf(input));
    if (standard && officialOnly) return refused();
    // The server holds its reads in handleFetch, which turns them into the rate-limit error.
    const pausing = standard && browser;
    const left = rateLimitPause.remaining();
    if (pausing && left > 0) return rateLimited(left);

    const response = await fetch(input, init);
    if (pausing && response.status === 429) rateLimitPause.start(response.headers.get('retry-after'));
    return response;
  };
}
