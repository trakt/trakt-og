import type { UserStats } from '../stats/userStatsSchema.ts';
import { formatRuntime } from '../utils/formatRuntime.ts';
import type { PanelCount, PanelTime, StatsPanel } from './StatsPanel.ts';
import { formatCount } from '../utils/formatCount.ts';

type Progress = NonNullable<UserStats['progress']>;

const MINUTES_PER_DAY = 1440;

const exact = formatCount;
const count = (n: number, word: string): PanelCount => ({ text: exact(n), word: n === 1 ? word : `${word}s` });

/** OG's `humanize_minutes` in parts, so the units can sit smaller than the numbers. */
const time = (minutes: number): PanelTime => ({
  parts: formatRuntime(minutes)
    .split(' ')
    .map((part) => ({ value: part.slice(0, -1), unit: part.slice(-1) })),
  spoken: formatRuntime(minutes, { short: false }),
});

function allTime(stats: UserStats) {
  const minutes = stats.total_minutes;
  const days = minutes / MINUTES_PER_DAY;
  const [value, unit] =
    days >= 365
      ? [(days / 365).toFixed(1), 'year']
      : days >= 1
        ? [String(Math.round(days)), 'day']
        : [String(Math.round(minutes / 60)), 'hour'];
  return {
    value,
    unit: value === '1' ? unit : `${unit}s`,
    spoken: formatRuntime(minutes, { short: false }),
    plays: count(stats.total_plays, 'play'),
  };
}

const share = (part: number, whole: number) => (part / whole) * 100;

function meter({ finished, started, dropped }: Progress) {
  const total = finished + started + dropped;
  if (total === 0) return null;
  return { finished: share(finished, total), started: share(started, total), dropped: share(dropped, total) };
}

function finished(counted: Progress | null, watched: number, hiddenInProgress: number) {
  if (!counted) return null;
  const progress = { ...counted, started: Math.max(counted.started - hiddenInProgress, 0) };
  return {
    finished: exact(progress.finished),
    watched: exact(watched),
    started: { text: exact(progress.started), word: 'in progress' },
    dropped: { text: exact(progress.dropped), word: 'dropped' },
    meter: meter(progress),
  };
}

/**
 * The dashboard greeting's stats panel: the all-time total with its plays, the shows finished, then what was watched
 * of shows and of movies, each with its watch time, plays and watched count, as OG's dashboard band counted them.
 * In Progress leaves out the `hiddenInProgress` shows, as the progress page does.
 */
export function toStatsPanel(stats: UserStats, hiddenInProgress = 0): StatsPanel {
  return {
    allTime: allTime(stats),
    finished: finished(stats.progress, stats.shows.watched, hiddenInProgress),
    shows: {
      time: time(stats.episodes.minutes),
      plays: count(stats.episodes.plays, 'play'),
      episodes: count(stats.episodes.watched, 'episode'),
      shows: count(stats.shows.watched, 'show'),
    },
    movies: {
      time: time(stats.movies.minutes),
      plays: count(stats.movies.plays, 'play'),
      movies: count(stats.movies.watched, 'movie'),
    },
  };
}
