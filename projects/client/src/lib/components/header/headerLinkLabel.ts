import * as m from '#lib/paraglide/messages.js';
import type { HeaderLink } from './HeaderLink.ts';

const PROFILE_PAGE_LABELS: Record<string, () => string> = {
  profile: m.page_title_profile,
  history: m.list_title_history,
  progress: m.list_title_progress,
  library: m.list_title_library,
  ratings: m.list_title_ratings,
  lists: m.page_title_lists,
  watchlist: m.list_title_watchlist,
  favorites: m.list_title_favorites,
  comments: m.label_stats_comments,
  notes: m.drawer_title_notes,
  network: m.header_network,
};

const MAIN_LABELS: Record<string, () => string> = {
  home: m.page_title_home,
  dashboard: m.og_text_dashboard,
  discover: m.page_title_discover,
  shows: m.page_title_shows,
  movies: m.page_title_movies,
  calendar: m.page_title_calendar,
  live: m.og_text_live,
  'movies-boxoffice': m.og_text_box_office,
};

const CHART_ID = /^(shows|movies)-(trending|recommendations|anticipated|popular|favorited|watched)$/;

/** A profile page's label, by the id `headerLinkChoices` gives it (`history`, `watchlist`, ...). */
export function profilePageLabel(id: string): string {
  return PROFILE_PAGE_LABELS[id]?.() ?? id;
}

function chartName(path: string | undefined): string | undefined {
  switch (path) {
    case 'trending':
      return m.list_title_trending();
    case 'recommendations':
      return m.og_text_recommendations();
    case 'anticipated':
      return m.list_title_most_anticipated();
    case 'popular':
      return m.list_title_most_popular();
    case 'favorited':
      return m.og_text_favorited();
    case 'watched':
      return m.og_text_watched();
    default:
      return undefined;
  }
}

function typeLabel(group: string | undefined): string {
  return group === 'movies' ? m.button_label_movies() : m.button_label_shows();
}

/**
 * The label the header bar shows for a link. Charts carry their type ("Trending Shows", "Recommended Movies"), except
 * that the recommended chart takes trakt-web's full titles.
 */
export function headerLinkLabel(link: HeaderLink): string {
  const chart = CHART_ID.exec(link.id);
  if (chart) {
    const [, group, path] = chart;
    if (path === 'recommendations') {
      return group === 'movies' ? m.list_title_recommended_movies() : m.list_title_recommended_shows();
    }

    const name = path === 'watched' ? m.og_text_most_watched() : chartName(path);
    return name ? `${name} ${typeLabel(group)}` : link.title;
  }

  if (link.group === 'profile') return profilePageLabel(link.id);

  return MAIN_LABELS[link.id]?.() ?? link.title;
}

/**
 * The shorter label the link picker's tiles show. Charts drop their type, since the picker groups them under Shows and
 * Movies.
 */
export function headerLinkChoiceLabel(link: HeaderLink): string {
  const chart = CHART_ID.exec(link.id);
  if (chart) return chartName(chart[2]) ?? link.label;

  if (link.group === 'profile') return profilePageLabel(link.id);

  return MAIN_LABELS[link.id]?.() ?? link.label;
}
