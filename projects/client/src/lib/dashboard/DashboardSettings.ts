import type { DashboardPrefs, DashboardSection, DashboardToggle } from './dashboardPrefs.ts';
import type { ListPin } from './listPins.ts';
import type { UpNextSortBy } from './upNextSorts.ts';

/** Up Next's sort: OG's key and direction, and its name for the help line. */
export type UpNextSort = { readonly by: UpNextSortBy; readonly how: 'asc' | 'desc'; readonly title: string };

/**
 * Everything the dashboard panels read from the viewer's settings, from
 * `/users/settings` and the per-browser `dashboardPrefs`. `toDashboardSettings` builds it.
 */
export type DashboardSettings = {
  readonly upNext: {
    readonly sort: UpNextSort;
    /** With "only favorites", how many favorite services the viewer has; 0 when it's off or they have none. */
    readonly favorites: number;
    readonly simpleProgress: boolean;
    /** Progress's Include Watchlisted: off, the watchlisted shows you haven't started stay out. */
    readonly includeWatchlisted: boolean;
    /** 's auto refresh, for the dashboard actions. */
    readonly refresh: boolean;
    readonly poster: DashboardPrefs['on_deck_poster'];
  };
  readonly schedule: {
    readonly filter: DashboardPrefs['upcoming_filter'];
    readonly movies: DashboardPrefs['upcoming_movies'];
    readonly startDay: DashboardPrefs['upcoming_start_day'];
    readonly poster: DashboardPrefs['upcoming_poster'];
  };
  readonly watchlist: {
    /** Picked on the panel; null, the watchlist's own. */
    readonly sort: DashboardPrefs['watchlist_sort'];
    /** The eye's Hide options picked on the panel. */
    readonly hide: DashboardPrefs['watchlist_hide'];
  };
  readonly recommendations: {
    readonly type: DashboardPrefs['recommendations_type'];
    readonly release: DashboardPrefs['recommendations_release'];
  };
  readonly socialFeed: {
    readonly period: DashboardPrefs['social_period'];
  };
  /** The movable panels and pinned lists, in the viewer's order. */
  readonly order: readonly DashboardSection[];
  /** The parts the viewer hid. Suggested People is cut, so it has no switch here. */
  readonly hidden: Readonly<Record<DashboardToggle, boolean>>;
  /** The lists pinned to the dashboard, each with its own hide switch. */
  readonly pins: readonly ListPin[];
};
