import { type Cookies, error } from '@sveltejs/kit';
import { signInRedirect } from '../auth/signInRedirect.ts';
import { hasAdvancedFilters, parseAdvancedFilters } from '../components/filters/advancedFilters.ts';
import { advancedFiltersQuery } from '../components/filters/advancedFiltersQuery.ts';
import { fromFilterDraft, toFilterDraft } from '../components/filters/filterDraft.ts';
import { type FilterSource, toFilterSources } from '../components/filters/watchNowFilter.ts';
import { calendarDisplay } from './calendarDisplay.ts';
import { calendarFilters } from './calendarFilters.ts';
import { calendarWatchNow } from './calendarWatchNow.ts';
import { api } from '../api/api.ts';
import { parseFadeHide } from '../components/filters/fadeHide.ts';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import { calendarRanges } from './calendarRanges.ts';
import { calendarWindow } from './calendarWindow.ts';
import { calendarFeedUrls } from './calendarFeedUrls.ts';
import { fetchCalendar } from './fetchCalendar.ts';
import { fetchHiddenCalendar, type HiddenCalendar } from './fetchHiddenCalendar.ts';
import { MY_CALENDARS } from './myCalendars.ts';
import { PUBLIC_CALENDARS } from './publicCalendars.ts';
import { toCalendarMonth } from './toCalendarMonth.ts';
import { toCalendarPreferences } from './toCalendarPreferences.ts';
import { dayIn } from '../utils/dayIn.ts';

type LoadCalendarParams = {
  fetch: typeof fetch;
  /** The layout's data, for the viewer's time zone and calendar settings. */
  parent: () => Promise<{ datePreferences: Pick<DatePreferences, 'timeZone'>; settings: unknown }>;
  url: URL;
  /** `all` is the public calendars (`/calendars/:slug`), `my` the viewer's (`/calendars/my/:slug`). */
  target: 'all' | 'my';
  slug: string;
  start: string | undefined;
  token: string | null;
  cookies: Pick<Cookies, 'get'>;
  /** The request's `Accept-Language`, for the locale's first day of the week. */
  languages?: string | null;
  sidenavHidden: boolean;
  now?: Date;
};

const NOTHING_HIDDEN: HiddenCalendar = { shows: new Set(), movies: new Set() };

/**
 * Loads one calendar month for SSR, with the viewer's display choices (list or month view, artwork, grouped episodes, week start)
 * from their cookies. The public calendars go without the user's token: a stale cookie token would get a
 * 401 from the worker for data that doesn't depend on it. The My calendars need one, and send a signed-out viewer (or
 * one whose token stopped working) to sign in. Signed in, both leave out what the viewer hid from the calendar, and
 * specials with the "hide specials" setting on, as OG did on every calendar. A My calendar is private, so the Worker
 * sends only its frame (`days` is null) and `startCalendarMonth` reads the month in the browser.
 */
export async function loadCalendar({
  fetch,
  parent,
  url,
  target,
  slug,
  start,
  token,
  cookies,
  languages,
  sidenavHidden,
  now = new Date(),
}: LoadCalendarParams) {
  const calendar = (target === 'my' ? MY_CALENDARS : PUBLIC_CALENDARS).find((c) => c.slug === slug);
  if (!calendar) error(404, 'Not Found');
  if (target === 'my' && !token) signInRedirect(url);

  // The feed range depends on the account's start day, so the calendar waits for the shared settings. The hidden list
  // (never rejects) only filters the result, so the calendar doesn't wait for it. A My calendar's reads, this one
  // included, start in the browser instead.
  const hiddenItems =
    token && target === 'all' ? fetchHiddenCalendar({ fetch, token }) : Promise.resolve(NOTHING_HIDDEN);
  const { datePreferences, settings } = await parent();
  const preferences = toCalendarPreferences(token ? settings : null);
  const { timeZone } = datePreferences;
  const today = dayIn(now, timeZone);
  // Both views page by month; the month grid pads its own weeks.
  const window = calendarWindow({ start, today, period: 'month', layout: 'list', startDay: preferences.startDay });
  const display = calendarDisplay({ cookies, languages });
  const ranges = calendarRanges(window.request.start_date, window.request.days);
  const filterConfig = calendarFilters({ slug, now });
  const filters = fromFilterDraft(toFilterDraft(parseAdvancedFilters(url.searchParams), filterConfig), filterConfig);
  // Advanced filters are for members: a signed-out link with them signs in and comes back filtered.
  if (!token && hasAdvancedFilters(filters)) signInRedirect(url);
  const query = advancedFiltersQuery(filters);
  const watchnow = calendarWatchNow(settings);
  const sources =
    filters.watchnow.length > 0
      ? api({ fetch })
          .watchnow.sources.country({ params: { countryCode: watchnow.country } })
          .then((response) =>
            response.status >= 200 && response.status < 300
              ? toFilterSources(response.body, watchnow.country)
              : new Map<string, FilterSource>(),
          )
          .catch(() => new Map<string, FilterSource>())
      : Promise.resolve(undefined);
  // Watch now is viewer-specific (country/favorites); other public filters carry no token.
  const calendarToken = target === 'my' || filters.watchnow.length > 0 ? token : null;
  const fetchItems = (filterQuery: Readonly<Record<string, string>>, token: string | null) =>
    Promise.all(
      ranges.map(async (range) => {
        const request = { target, slug: calendar.slug, range, filters: filterQuery };
        const response = await fetchCalendar({ client: api({ fetch, token }).calendars, ...request });
        return response === 'signed-out' && target === 'all'
          ? fetchCalendar({ ...request, client: api({ fetch }).calendars })
          : response;
      }),
    );
  // Filtered, the sidebar counts "12 of 40": the same month without filters, fetched alongside.
  const filtered = hasAdvancedFilters(filters);
  const month =
    target === 'my'
      ? undefined
      : await Promise.all([
          fetchItems(query, calendarToken),
          filtered ? fetchItems({}, null) : Promise.resolve(undefined),
          hiddenItems,
        ]).then(([responses, unfilteredResponses, hidden]) => {
          if ([...responses, ...(unfilteredResponses ?? [])].some((items) => items === 'signed-out')) {
            signInRedirect(url);
          }
          const flatten = (lists: typeof responses) => lists.flatMap((items) => (items === 'signed-out' ? [] : items));
          return toCalendarMonth({
            items: flatten(responses),
            unfilteredItems: unfilteredResponses && flatten(unfilteredResponses),
            hidden,
            hideSpecials: preferences.hideSpecials,
            filters,
            dates: window.dates,
            timeZone,
          });
        });

  return {
    calendar,
    filterConfig,
    filters,
    filterSources: await sources,
    watchNowCountry: watchnow.country,
    watchNowFavorites: watchnow.favorites,
    target,
    today,
    window,
    preferences,
    display,
    /** Null for a My calendar: the browser reads its month, since it is private and costly on the Worker. */
    days: month?.days ?? null,
    /** Without filters: what the sidebar's counts are out of. Left out when nothing is filtered. */
    totals: month?.totals,
    // OG's eye menu, one choice for every calendar (`filter-fade-calendars-*`). The page fades and hides by the overlay.
    fadeHide: {
      fade: parseFadeHide(cookies.get('filter-fade-calendars')),
      hide: parseFadeHide(cookies.get('filter-hide-calendars')),
    },
    // OG's VIP sidebar toggle; the page ignores it for everyone else.
    sidenavHidden,
    // The sidebar's own state, so SSR renders it as the viewer left it.
    sidebar: {
      collapsed: cookies.get('sidebar_collapsed') !== undefined,
      filters: cookies.get('sidebar_filters') !== 'closed',
      display: cookies.get('sidebar_display') !== 'closed',
      feed: cookies.get('sidebar_feed') !== 'closed',
      saved: cookies.get('sidebar_saved') !== 'closed',
    },
    feedUrls: calendarFeedUrls(settings),
  };
}
