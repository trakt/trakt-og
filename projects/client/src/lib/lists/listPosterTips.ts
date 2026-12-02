import { z } from 'zod/v4';
import { episodeNumber } from '../components/media/episodeTags.ts';
import { posterTitle } from './posterTitle.ts';

/** A list poster's tooltip: a movie's or show's title, or a season's or episode's show over its number and title. */
export type ListPosterTip = string | { readonly show: string; readonly number?: string; readonly title?: string };

type Fetch = (path: string) => Promise<Response>;

const PATH = /\/(movies|shows|seasons|episodes)\/(\d+)\//;

const ids = z.object({ trakt: z.number() });
const itemsSchema = z.array(
  z.object({
    type: z.string(),
    movie: z.object({ title: z.string().nullish(), ids }).nullish(),
    show: z.object({ title: z.string().nullish(), ids }).nullish(),
    season: z.object({ number: z.number(), ids }).nullish(),
    episode: z.object({ season: z.number(), number: z.number(), title: z.string().nullish() }).nullish(),
  }),
);
type Item = z.infer<typeof itemsSchema>[number];

const rows = new Map<number, Promise<readonly (ListPosterTip | undefined)[]>>();

/**
 * A list row's poster tooltips, when the list only gave its art: one public lookup of its first items, kept for the
 * session. The art comes in the list's rank order, so each poster is its item; an episode's or season's art is its
 * season's poster, so only the item can say which it is. Where the items don't line up with the art (a list sorted
 * some other way), a movie or show is looked up by the id in its art instead, and a season's poster goes without.
 */
export function listPosterTips(
  { id, images }: { id: number; images: readonly (string | undefined)[] },
  fetch: Fetch,
): Promise<readonly (ListPosterTip | undefined)[]> {
  const cached = rows.get(id);
  if (cached) return cached;
  const tips = lookUp(id, images, fetch).catch(() => images.map(() => undefined));
  rows.set(id, tips);
  return tips;
}

async function lookUp(id: number, images: readonly (string | undefined)[], fetch: Fetch) {
  const response = await fetch(`/lists/${id}/items?limit=${images.length}&page=1`);
  const items = response.ok ? itemsSchema.parse(await response.json()) : [];
  const art = images.map((image) => image?.match(PATH)?.slice(1));
  const linedUp = art.every((parts, i) => !parts || matches(parts, items[i]));
  if (linedUp) return art.map((parts, i) => (parts ? tipOf(items[i]) : undefined));
  return Promise.all(
    images.map((image, i) => (image && art[i]?.[0] !== 'seasons' ? posterTitle(image, fetch) : undefined)),
  );
}

function matches([folder, id]: string[], item: Item | undefined) {
  const trakt = Number(id);
  if (folder === 'movies') return item?.type === 'movie' && item.movie?.ids.trakt === trakt;
  if (folder === 'shows') return item?.type === 'show' && item.show?.ids.trakt === trakt;
  if (folder === 'seasons') {
    return (item?.type === 'season' && item.season?.ids.trakt === trakt) || item?.type === 'episode';
  }
  return item?.type === 'episode';
}

function tipOf(item: Item | undefined): ListPosterTip | undefined {
  if (item?.type === 'movie') return item.movie?.title ?? undefined;
  const show = item?.show?.title ?? undefined;
  if (!show) return undefined;
  if (item?.type === 'season' && item.season) return { show, title: `Season ${item.season.number}` };
  if (item?.type === 'episode' && item.episode) {
    return { show, number: episodeNumber(item.episode, null), title: item.episode.title ?? undefined };
  }
  return show;
}
