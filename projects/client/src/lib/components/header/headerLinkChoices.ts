import { calendarHome } from '#lib/calendars/calendarHome.ts';
import { MY_CALENDARS, type MyCalendar } from '#lib/calendars/myCalendars.ts';
import { PUBLIC_CALENDARS, type PublicCalendar } from '#lib/calendars/publicCalendars.ts';
import { m } from '#lib/paraglide/messages.js';
import type { HeaderLink } from './HeaderLink.ts';

type HeaderLinkChoicesParams = {
  /** The viewer's slug, for their profile pages. Null while signed out or while a session renews. */
  slug: string | null;
  signedIn: boolean;
  /** VIPs and directors, who can pick Live. */
  live: boolean;
};

// [path, title]; a page's path is also its link's id.
const PROFILE_PAGES = [
  ['history', m.header_link_history],
  ['progress', m.header_link_progress],
  ['library', m.header_link_library],
  ['ratings', m.header_link_ratings],
  ['lists', m.header_link_lists],
  ['watchlist', m.header_link_watchlist],
  ['favorites', m.header_link_favorites],
  ['comments', m.header_link_comments],
  ['notes', m.header_link_notes],
  ['network', m.header_link_network],
] as const;

// [path, picker label, bar title for Shows, bar title for Movies], in the chart nav's order (chartLinks).
const CHARTS = [
  ['trending', m.header_link_trending, m.header_link_trending_shows, m.header_link_trending_movies],
  ['recommendations', m.header_link_recommendations, m.header_link_recommended_shows, m.header_link_recommended_movies],
  ['anticipated', m.header_link_anticipated, m.header_link_anticipated_shows, m.header_link_anticipated_movies],
  ['popular', m.header_link_popular, m.header_link_popular_shows, m.header_link_popular_movies],
  ['favorited', m.header_link_favorited, m.header_link_favorited_shows, m.header_link_favorited_movies],
  ['watched', m.header_link_watched, m.header_link_most_watched_shows, m.header_link_most_watched_movies],
] as const;

// Each calendar's picker label, then its bar title as a My and as an All calendar.
const CALENDAR_LABELS: Record<MyCalendar['slug'], () => string> = {
  'shows-movies': m.header_link_shows_movies,
  shows: m.header_link_shows,
  premieres: m.header_link_premieres,
  'new-shows': m.header_link_new_shows,
  finales: m.header_link_finales,
  movies: m.header_link_movies,
  streaming: m.header_link_streaming,
  dvd: m.header_link_dvd,
};

const MY_CALENDAR_TITLES: Record<MyCalendar['slug'], () => string> = {
  'shows-movies': m.header_link_my_shows_movies,
  shows: m.header_link_my_shows,
  premieres: m.header_link_my_premieres,
  'new-shows': m.header_link_my_new_shows,
  finales: m.header_link_my_finales,
  movies: m.header_link_my_movies,
  streaming: m.header_link_my_streaming,
  dvd: m.header_link_my_dvd,
};

const ALL_CALENDAR_TITLES: Record<PublicCalendar['slug'], () => string> = {
  premieres: m.header_link_all_premieres,
  'new-shows': m.header_link_all_new_shows,
  finales: m.header_link_all_finales,
  movies: m.header_link_all_movies,
  streaming: m.header_link_all_streaming,
  dvd: m.header_link_all_dvd,
};

function charts(group: 'shows' | 'movies'): HeaderLink[] {
  return CHARTS.map(([path, label, showsTitle, moviesTitle]) => ({
    id: `${group}-${path}`,
    title: group === 'shows' ? showsTitle() : moviesTitle(),
    label: label(),
    group,
    href: `/${group}/${path}`,
  }));
}

// The picker lists each calendar under My Calendars or All Calendars; the bar says which.
function calendars(signedIn: boolean): HeaderLink[] {
  const mine = MY_CALENDARS.map(({ slug }) => ({
    id: `calendar-my-${slug}`,
    title: MY_CALENDAR_TITLES[slug](),
    label: CALENDAR_LABELS[slug](),
    group: 'my-calendars' as const,
    href: `/calendars/my/${slug}`,
  }));
  const all = PUBLIC_CALENDARS.map(({ slug }) => ({
    id: `calendar-${slug}`,
    title: ALL_CALENDAR_TITLES[slug](),
    label: CALENDAR_LABELS[slug](),
    group: 'all-calendars' as const,
    href: `/calendars/${slug}`,
  }));
  return [...(signedIn ? mine : []), ...all];
}

/**
 * Every link the header can show, in the picker's order: the main links, the show charts, the movie charts with Box
 * Office, the calendars, My before All like OG's sidebar, then the viewer's profile pages. The main links after Home
 * are the bar's defaults (`headerLinkPrefs.DEFAULTS`); Live, the world map live, comes after them for VIPs and
 * directors. Home opens `/home`, which skips the signed-in redirect to the dashboard.
 */
export function headerLinkChoices({ slug, signedIn, live }: HeaderLinkChoicesParams): HeaderLink[] {
  const main = (id: string, title: string, href: string): HeaderLink => ({
    id,
    title,
    label: title,
    group: 'main',
    href,
  });
  const profile = (id: string, title: string, path: string, exact = false): HeaderLink => ({
    id,
    title,
    label: title,
    group: 'profile',
    href: `/users/${slug}${path}`,
    exact,
  });

  return [
    main('home', m.header_link_home(), '/home'),
    ...(signedIn ? [main('dashboard', m.header_link_dashboard(), '/dashboard')] : []),
    main('discover', m.header_link_discover(), '/discover'),
    main('shows', m.header_link_shows(), '/shows/trending'),
    main('movies', m.header_link_movies(), '/movies/trending'),
    main('calendar', m.header_link_calendar(), calendarHome(signedIn)),
    ...(live ? [main('live', m.header_link_live(), '/live')] : []),
    ...charts('shows'),
    ...charts('movies'),
    {
      id: 'movies-boxoffice',
      title: m.header_link_box_office(),
      label: m.header_link_box_office(),
      group: 'movies',
      href: '/movies/boxoffice',
    },
    ...calendars(signedIn),
    ...(slug
      ? [
          profile('profile', m.header_link_profile(), '', true),
          ...PROFILE_PAGES.map(([path, title]) => profile(path, title(), `/${path}`)),
        ]
      : []),
  ];
}
