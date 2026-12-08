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

const inFlight = new Map<string, Promise<Response>>();

/** The key two identical GETs share, or `undefined` for anything that must not be shared. */
function sharedKey(input: RequestInfo | URL, init: RequestInit | undefined): string | undefined {
  if (input instanceof Request || init?.signal) return undefined;
  if ((init?.method ?? 'GET').toUpperCase() !== 'GET') return undefined;

  const headers = [...new Headers(init?.headers)].sort(([a], [b]) => a.localeCompare(b));
  return `${String(input)}\n${JSON.stringify(headers)}`;
}

/**
 * `fetch`, aware of what the client ID may call. On `standard`, an Official-only route gets the API's 403 here,
 * without a request, so it doesn't spend the lower rate limit. In the browser, after a 429, or a run of requests the
 * firewall blocked before they answered, it answers 429 itself until the pause runs out (`rateLimitPause`), and
 * identical GETs in flight at once share one request.
 */
export function apiAccessFetch({ fetch }: ApiAccessFetchParams): typeof globalThis.fetch {
  const standard = isStandardApi();

  const send: typeof globalThis.fetch = async (input, init) => {
    try {
      const response = await fetch(input, init);
      rateLimitPause.answered();
      if (response.status === 429) rateLimitPause.start(response.headers.get('retry-after'));
      return response;
    } catch (error) {
      if (error instanceof TypeError) rateLimitPause.networkFailed();
      throw error;
    }
  };

  const share: typeof globalThis.fetch = async (input, init) => {
    const key = sharedKey(input, init);
    if (!key) return send(input, init);

    const existing = inFlight.get(key);
    const request = existing ?? send(input, init);
    if (!existing) {
      inFlight.set(key, request);
      const release = () => inFlight.delete(key);
      request.then(release, release);
    }
    return (await request).clone();
  };

  return async (input, init) => {
    if (standard && officialOnlyPath(pathnameOf(input))) return refused();
    // The server holds its reads in handleFetch, which turns them into the rate-limit error.
    if (!browser) return fetch(input, init);

    const left = rateLimitPause.remaining();
    if (left > 0) return rateLimited(left);

    return share(input, init);
  };
}
