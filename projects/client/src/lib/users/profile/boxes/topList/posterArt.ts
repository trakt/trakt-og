import { mediaImage } from '../../../../images/mediaImage.ts';

/** `media.trakt.tv/movies/843/medium/poster.webp`, as the API sends them. */
const POSTER = /(?:^|\/)(movies|shows)\/(\d+)\/[a-z]+\/poster\./;

/**
 * A poster or the fanart of the movie or show a list poster belongs to, read from the poster's path: the example above
 * is movie 843. Built from the id, like every other box's art. Anything else has none.
 */
export function posterArt(path: string | null | undefined, slot: 'poster' | 'fanart'): string | undefined {
  const match = path?.match(POSTER);
  if (!match) return undefined;
  const [, folder, id] = match;
  const type = folder === 'movies' ? 'movie' : 'show';
  return mediaImage({ type, id: Number(id), slot, size: 'thumb' });
}
