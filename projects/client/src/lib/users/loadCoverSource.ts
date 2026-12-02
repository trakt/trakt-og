import { z } from 'zod/v4';
import { episodeNumber } from '../components/media/episodeTags.ts';
import type { CoverType } from '../components/summary/coverImage.ts';

const media = z.object({
  ids: z.object({ trakt: z.number(), slug: z.string() }),
  title: z.string().nullish(),
  year: z.number().nullish(),
});
const rowsSchema = z.array(
  z.object({
    movie: media.nullish(),
    show: media.nullish(),
    episode: z.object({ season: z.number(), number: z.number() }).nullish(),
  }),
);

/** What a profile cover shows, as the person page's fanart tag bar: the title, then its year or an episode's number. */
export type CoverSource = readonly { readonly title: string; readonly href?: string }[];

/** One public lookup names the movie, show or episode a profile's cover image comes from. */
export async function loadCoverSource({
  type,
  id,
  fetch,
}: {
  type: CoverType;
  id: number;
  fetch: (path: string) => Promise<Response>;
}): Promise<CoverSource | null> {
  const response = await fetch(`/search/trakt/${id}?type=${type}`);
  if (!response.ok) return null;
  const row = rowsSchema.parse(await response.json()).at(0);
  const item = type === 'movie' ? row?.movie : row?.show;
  if (!item?.title) return null;
  const href = `/${type === 'movie' ? 'movies' : 'shows'}/${item.ids.slug}`;
  if (type !== 'episode') {
    return [{ title: item.title, href }, ...(item.year ? [{ title: String(item.year) }] : [])];
  }
  const episode = row?.episode;
  if (!episode) return null;
  return [
    { title: item.title, href },
    { title: episodeNumber(episode, null), href: `${href}/seasons/${episode.season}/episodes/${episode.number}` },
  ];
}
