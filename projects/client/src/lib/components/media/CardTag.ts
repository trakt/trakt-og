import type { AirsTip } from './AirsTip.ts';

/** One of OG's card tags (CardTag): a fanart card's, a calendar card's, or a schedule row's. */
export type CardTag = {
  text: string;
  /** Raw SVG before the text: a rating's heart. */
  icon?: string;
  /** Its own color instead of a kind's: a rating's. */
  color?: string;
  /** The pulsing dot before the text, for something playing now. */
  live?: boolean;
  /** Makes the tag a link: a VIP's network tag, to its popular shows. */
  href?: string;
  /** More of it after `text`, split by thin lines: a streaming day, then "Streaming". */
  segments?: readonly string[];
  /** A streaming tag's broadcast, as its tooltip, and the tag takes keyboard focus to show it. */
  airs?: AirsTip;
  /** A plain tooltip naming what the tag shows: the check-in dialog's "Release date". */
  tooltip?: string;
  /** OG's h4 classes over a fanart. `primary` is the brand red; the `series-premiere` to `trailer` kinds are
   * OG's `episode-type-*` colors. */
  kind?:
    | 'primary'
    | 'premiere'
    | 'generic'
    | 'collect'
    | 'list'
    | 'favorite'
    | 'subscribe'
    | 'series-premiere'
    | 'season-premiere'
    | 'mid-season-premiere'
    | 'mid-season-finale'
    | 'season-finale'
    | 'series-finale'
    | 'bonus'
    | 'trailer';
};
