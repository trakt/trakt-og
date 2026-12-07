import { api } from '../api/api.ts';
import { fetchListSummary } from './fetchListSummary.ts';

type Params = {
  fetch: typeof globalThis.fetch;
  id: string;
  query?: { extended?: 'images' };
};

/** An official list's summary by slug or Trakt id. The API resolves a slug to its official list first. */
export function fetchOfficialListSummary({ fetch, id, query }: Params) {
  return fetchListSummary(() => api({ fetch }).lists.summary({ params: { id }, query }));
}
