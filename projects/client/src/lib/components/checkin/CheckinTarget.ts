import type { episodeType } from '../media/episodeTags.ts';

/** What the check-in modal shows and sends. OG read these from the button's `item_checkin_attributes`. */
export interface CheckinTarget {
  readonly type: 'movie' | 'episode';
  readonly id: number;
  /** API's full title: "Fight Club (1999)", `Breaking Bad 1x01 "Pilot"`. Fills `[item]` and the toasts. */
  readonly fullTitle: string;
  /** The movie or show title, the dialog's heading. */
  readonly topTitle: string;
  /** The movie's or show's year, after the heading. */
  readonly year?: number;
  /** A movie's release day, "2026-07-17". */
  readonly released?: string;
  /** Minutes: the movie's, or the episode's, else its show's. */
  readonly runtime?: number;
  readonly fanart?: string;
  readonly episode?: {
    /** "1x01" */
    readonly number: string;
    readonly title: string;
    readonly firstAired?: string;
    /** A premiere or finale: "Season Premiere" in its own color. */
    readonly type?: ReturnType<typeof episodeType>;
    readonly screenshot?: string;
  };
}
