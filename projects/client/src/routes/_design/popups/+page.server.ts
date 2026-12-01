import { api } from '../../../lib/api/api.ts';
import { mediaImage } from '../../../lib/images/mediaImage.ts';

/** Fight Club's real fanart, for the art dialogs' headers. Public, so it goes without the token. */
export async function load({ fetch }) {
  const response = await api({ fetch }).movies.summary({
    params: { id: 'fight-club-1999' },
    query: { extended: 'full' },
  });

  return {
    fanart:
      response.status === 200
        ? mediaImage({ type: 'movie', id: response.body.ids.trakt, slot: 'fanart', size: 'medium' })
        : undefined,
  };
}
