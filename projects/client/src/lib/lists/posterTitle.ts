import { z } from 'zod/v4';
import { episodeNumber } from '../components/media/episodeTags.ts';

const PATH = /\/(movies|shows|episodes)\/(\d+)\//;
const TYPES = { movies: 'movie', shows: 'show', episodes: 'episode' } as const;

const rowsSchema = z.array(
  z.object({
    movie: z.object({ title: z.string().nullish() }).nullish(),
    show: z.object({ title: z.string().nullish() }).nullish(),
    episode: z.object({ season: z.number(), number: z.number() }).nullish(),
  }),
);

const titles = new Map<string, Promise<string | undefined>>();

/** Whether a list poster's title can be looked up: a movie's, show's or episode's art on media.trakt.tv. */
export function canLookUpPosterTitle(image: string | undefined): image is string {
  return PATH.test(image ?? '');
}

/**
 * A list poster's title, for its tooltip, when the list only gave its art: one public lookup by the Trakt id in the
 * art's path, kept for the session. "Fight Club", or an episode's "Breaking Bad 2x01".
 */
export function posterTitle(image: string, fetch: (path: string) => Promise<Response>): Promise<string | undefined> {
  const cached = titles.get(image);
  if (cached) return cached;
  const title = lookUp(image, fetch).catch(() => undefined);
  titles.set(image, title);
  return title;
}

async function lookUp(image: string, fetch: (path: string) => Promise<Response>) {
  const [, folder = '', id = ''] = image.match(PATH) ?? [];
  const type = TYPES[folder as keyof typeof TYPES];
  if (!type) return undefined;
  const response = await fetch(`/search/trakt/${id}?type=${type}`);
  if (!response.ok) return undefined;
  const row = rowsSchema.parse(await response.json()).at(0);
  if (type === 'movie') return row?.movie?.title ?? undefined;
  const show = row?.show?.title ?? undefined;
  return type === 'episode' && show && row?.episode ? `${show} ${episodeNumber(row.episode, null)}` : show;
}
