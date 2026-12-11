/** The featured list: the owner's top public list, or their watchlist. */
export type FeaturedListView = {
  readonly name: string;
  readonly href: string;
  /** How many items, 0 when the list is empty. */
  readonly items: number;
  /** The first item's fanart. */
  readonly image?: string;
  /** Up to three posters for the fanned stack. */
  readonly posters: readonly string[];
  /** The watchlist's first titles, next up: "The Pitt", "Andor", "Slow Horses". Empty for a list. */
  readonly next: readonly string[];
};
