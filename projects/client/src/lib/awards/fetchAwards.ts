import { rawApiFetch } from '../api/rawApiFetch.ts';
import { type AwardRow, awardsSchema } from './awardsSchema.ts';

type Params = {
  fetch: typeof globalThis.fetch;
  type: 'movie' | 'show';
  /** The title's slug or Trakt id. */
  id: string;
};

/** A title's award rows. Public, so it goes without the token. Empty for a title without any and a failed read. */
export async function fetchAwards({ fetch, type, id }: Params): Promise<AwardRow[]> {
  const response = await rawApiFetch({ fetch, path: `/${type}s/${id}/awards` }).catch(() => null);
  if (response?.status !== 200) return [];
  const body = awardsSchema.safeParse(await response.json().catch(() => null));
  return body.success ? body.data : [];
}
