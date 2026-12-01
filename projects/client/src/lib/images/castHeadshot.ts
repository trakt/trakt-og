import type { PortraitId } from './mediaFolder.ts';
import { mediaImage, withFallback } from './mediaImage.ts';

/** The show or movie whose portraits a cast list shows. */
export type PortraitOf = {
  readonly media: 'show' | 'movie';
  readonly id: number;
  /** A season's or episode's cast tries the season's portrait before the show's. */
  readonly season?: number;
  /** The week's link token (`loadPortraitToken`): media.trakt.tv refuses a portrait link without it. */
  readonly token: string;
};

/** An actor's portraits in one title, best first: the season's, then the show's or movie's. */
export function portraitCandidates(personId: number, portraitOf: PortraitOf, size: 'thumb' | 'medium'): string[] {
  const { media, id, season, token } = portraitOf;
  const ids: PortraitId[] = [
    ...(season === undefined ? [] : [`${media}-${id}-s${season}-${personId}` as const]),
    `${media}-${id}-${personId}`,
  ];
  return ids.map(
    (portrait) => `${mediaImage({ type: 'portrait', id: portrait, slot: 'portrait', size })}?verify=${token}`,
  );
}

/** One URL that tries each of `images` in turn, then `last`. */
export function fallbackChain(images: readonly string[], last: string): string {
  return images.reduceRight((fallback, image) => withFallback(image, fallback), last);
}

/**
 * A cast card's thumb. With `portraitOf`, it's the actor in character: the season's portrait, then the show's, then
 * their headshot, then the card's placeholder. Most cast have no portrait, and a missing one is a 404.
 */
export function castHeadshot(personId: number, portraitOf?: PortraitOf): string {
  const headshot = mediaImage({ type: 'person', id: personId, slot: 'headshot', size: 'thumb' });
  return portraitOf ? fallbackChain(portraitCandidates(personId, portraitOf, 'thumb'), headshot) : headshot;
}
