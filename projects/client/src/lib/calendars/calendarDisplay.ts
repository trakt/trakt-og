import { localeWeekStart } from '../utils/localeWeekStart.ts';
import type { toCalendarPreferences } from './toCalendarPreferences.ts';

export type CalendarView = 'list' | 'month' | 'agenda';
export type CalendarArtwork = ReturnType<typeof toCalendarPreferences>['imageType'];
export type CalendarEpisodes = 'grouped' | 'each';
export type CalendarWeekday = (typeof CALENDAR_WEEKDAYS)[number];

/** How the calendar shows its month: the sidebar's Display section. */
export type CalendarDisplay = {
  readonly view: CalendarView;
  readonly artwork: CalendarArtwork;
  readonly episodes: CalendarEpisodes;
  readonly weekStart: CalendarWeekday;
};

/** The cookies the Display section writes, a year each, shared by every calendar. */
export const CALENDAR_DISPLAY_COOKIES = {
  view: 'calendar_view',
  artwork: 'calendar_artwork',
  episodes: 'calendar_episodes',
  weekStart: 'calendar_week_start',
} as const;

/** Sunday first, so a day's index is its `getUTCDay()`. */
export const CALENDAR_WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

/** The artwork the Display section offers, in its order. */
export const CALENDAR_ARTWORK = [
  'poster',
  'logo',
  'fanart',
  'screenshot',
  'none',
] as const satisfies readonly CalendarArtwork[];

type CalendarDisplayParams = {
  cookies: { readonly get: (name: string) => string | undefined };
  /** The request's `Accept-Language`, whose locale starts the week until the viewer picks a day. */
  languages?: string | null;
};

const isView = (value: string | undefined): value is CalendarView =>
  value === 'list' || value === 'month' || value === 'agenda';
const isEpisodes = (value: string | undefined): value is CalendarEpisodes => value === 'grouped' || value === 'each';
const isWeekday = (value: string | undefined): value is CalendarWeekday =>
  CALENDAR_WEEKDAYS.some((day) => day === value);
const isArtwork = (value: string | undefined): value is CalendarArtwork =>
  CALENDAR_ARTWORK.some((artwork) => artwork === value);

/**
 * The viewer's display choices from their cookies: the month, posters and grouped episodes by default, and the week
 * starting where their locale starts it.
 */
export function calendarDisplay({ cookies, languages }: CalendarDisplayParams): CalendarDisplay {
  const view = cookies.get(CALENDAR_DISPLAY_COOKIES.view);
  const artwork = cookies.get(CALENDAR_DISPLAY_COOKIES.artwork);
  const episodes = cookies.get(CALENDAR_DISPLAY_COOKIES.episodes);
  const weekStart = cookies.get(CALENDAR_DISPLAY_COOKIES.weekStart);
  return {
    view: isView(view) ? view : 'month',
    artwork: isArtwork(artwork) ? artwork : 'poster',
    episodes: isEpisodes(episodes) ? episodes : 'grouped',
    weekStart: isWeekday(weekStart) ? weekStart : (CALENDAR_WEEKDAYS[localeWeekStart(languages)] ?? 'sunday'),
  };
}
