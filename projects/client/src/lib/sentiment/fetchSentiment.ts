import { rawApiFetch } from '../api/rawApiFetch.ts';
import type { Sentiment } from './Sentiment.ts';
import { sentimentSchema } from './sentimentSchema.ts';
import { toSentiment } from './toSentiment.ts';

type Params = {
  fetch: typeof globalThis.fetch;
  /** The route only answers a signed-in viewer, so a guest has none. */
  token: string | null;
  type: 'movie' | 'show';
  /** The title's slug or Trakt id. */
  id: string;
};

/** What popular comments say about a title. Null for a guest, a title without it, and a failed or malformed read. */
export async function fetchSentiment({ fetch, token, type, id }: Params): Promise<Sentiment | null> {
  if (!token) return null;
  const response = await rawApiFetch({
    fetch,
    token,
    path: `/v3/media/${type}/${id}/info/0/version/2?locale=en`,
  }).catch(() => null);
  if (response?.status !== 200) return null;
  const body = sentimentSchema.safeParse(await response.json().catch(() => null));
  return body.success ? toSentiment(body.data) : null;
}
