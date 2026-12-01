import type { PortraitOf } from './castHeadshot.ts';

/** The title a cast list showed its actors in, without the week's token. */
export type PortraitTitle = Omit<PortraitOf, 'token'>;

const ID = /^\d+$/;

/** A person link's title: `?movie=120`, `?show=1388`, or `?show=1388&season=2`. */
export function writePortraitTitle(params: URLSearchParams, { media, id, season }: PortraitTitle): void {
  params.set(media, String(id));
  if (season !== undefined) params.set('season', String(season));
}

/** Reads `writePortraitTitle`'s params back. Both titles at once, or a malformed id, is none. */
export function readPortraitTitle(search: URLSearchParams): PortraitTitle | null {
  const movie = search.get('movie');
  const show = search.get('show');
  const season = search.get('season');
  if (movie !== null && show === null) return ID.test(movie) ? { media: 'movie', id: Number(movie) } : null;
  if (show === null || movie !== null || !ID.test(show)) return null;
  if (season === null) return { media: 'show', id: Number(show) };
  return ID.test(season) ? { media: 'show', id: Number(show), season: Number(season) } : null;
}

/** A cast card's link: the person's page, which opens on the same portrait when the card showed one. */
export function castPersonHref(slug: string, portraitOf?: PortraitTitle): string {
  if (!portraitOf) return `/people/${slug}`;
  const params = new URLSearchParams();
  writePortraitTitle(params, portraitOf);
  return `/people/${slug}?${params}`;
}
