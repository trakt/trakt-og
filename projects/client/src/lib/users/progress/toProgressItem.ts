import type { CollectedItem } from '../../overlay/CollectedItem.ts';
import { watchedSince } from '../../progress/watchedSince.ts';
import type { CachedShow } from '../../shows/cache/CachedShow.ts';
import type { CatalogEpisode, ShowCatalog } from '../../shows/cache/ShowCatalog.ts';
import { hasEpisodeAired } from '../../shows/hasEpisodeAired.ts';
import { episodeRuntime } from './episodeRuntime.ts';
import { nextEpisode } from './nextEpisode.ts';
import type { ProgressEpisodeData, ProgressItem, ProgressSeasonData } from './ProgressItem.ts';

/** Season number to an episode key (its id when watched, its number when collected) to the value. */
type Seasons<T> = ReadonlyMap<number, ReadonlyMap<number, T>>;

type ToProgressItemParams = {
  show: CachedShow;
  /** The show's watches from the overlay, by episode id. */
  watched?: Seasons<readonly string[]>;
  /** The show's library from the overlay, by episode number: an unwatched episode in it shows in the library's color. */
  collected?: Seasons<CollectedItem>;
  /** A rewatch: only watches since then count toward done. */
  resetAt?: string;
  droppedAt?: string;
  /** Season numbers hidden from this tab. */
  hiddenSeasons?: ReadonlySet<number>;
  catalog?: ShowCatalog;
  includeSpecials: boolean;
  useLastActivity: boolean;
  now: number;
};

const latest = (dates: readonly string[]) =>
  dates.reduce<string | undefined>((max, date) => (max === undefined || date > max ? date : max), undefined);
const collectedAt = (item: CollectedItem | undefined) => (typeof item === 'string' ? item : item?.at);
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Without a catalog: the summary's aired count against the overlay's episodes, specials left out like the count, and
 * hidden seasons left out like the catalog's. The last watch skips specials unless they count, as the catalog's does,
 * so the row sorts the same before and after its catalog loads.
 */
function fromSummary(params: ToProgressItemParams): ProgressItem {
  const { show, watched, resetAt, droppedAt, hiddenSeasons, includeSpecials } = params;
  const aired = show.airedEpisodes ?? 0;
  const runtime = episodeRuntime(show);
  const visible = [...(watched ?? [])].filter(([number]) => !hiddenSeasons?.has(number));

  const watches = visible.filter(([number]) => number > 0).flatMap(([, episodes]) => [...episodes.values()]);
  const plays = sum(watches.map((dates) => dates.length));
  const since = watchedSince(resetAt);
  const done = watches.filter((dates) => dates.some(since)).length;
  const completed = Math.min(done, aired);
  const lastAt = latest(
    visible
      .filter(([number]) => number > 0 || includeSpecials)
      .flatMap(([, episodes]) => [...episodes.values()].flat()),
  );

  return {
    show,
    aired,
    completed,
    plays,
    minutesWatched: Math.round(plays * runtime),
    minutesLeft: Math.round((aired - completed) * runtime),
    exact: false,
    lastAt,
    resetAt,
    droppedAt,
  };
}

type Episode = ProgressEpisodeData & { readonly episode: CatalogEpisode };

/**
 * With a catalog: every aired, unhidden episode, so the counts, times, seasons and next episode are exact. Hidden
 * seasons are counted the same way, apart, so the season list can offer them back.
 */
function fromCatalog(params: ToProgressItemParams, catalog: ShowCatalog): ProgressItem {
  const { show, watched, collected, resetAt, droppedAt, hiddenSeasons, includeSpecials, useLastActivity, now } = params;
  const aired = (episode: CatalogEpisode) => hasEpisodeAired(episode.releasedAt ?? episode.firstAired, now);
  const since = watchedSince(resetAt);

  const counted = catalog.seasons
    .filter(({ number }) => number > 0 || includeSpecials)
    .map((season) => ({
      season,
      upcoming: season.episodes.filter((episode) => !aired(episode)),
      episodes: season.episodes.filter(aired).map((episode): Episode => {
        const dates = watched?.get(season.number)?.get(episode.id) ?? [];
        const added = collectedAt(collected?.get(season.number)?.get(episode.number));
        const runtime = episode.runtime ?? show.runtime ?? 0;
        return {
          episode,
          runtime,
          id: episode.id,
          number: episode.number,
          title: episode.title,
          done: dates.some(since),
          collected: added !== undefined,
          plays: dates.length,
          minutesWatched: dates.length * runtime,
          at: latest(dates),
          firstAired: episode.firstAired,
          streamsOn: episode.streamsOn,
          rating: episode.rating,
        };
      }),
    }))
    .filter(({ episodes, upcoming }) => episodes.length > 0 || upcoming.length > 0);
  const isHidden = ({ season }: (typeof counted)[number]) => Boolean(hiddenSeasons?.has(season.number));
  const seasons = counted.filter((entry) => !isHidden(entry));

  const toSeason = ({ season, episodes, upcoming }: (typeof counted)[number]): ProgressSeasonData => ({
    number: season.number,
    title: season.title,
    aired: episodes.length,
    completed: episodes.filter(({ done }) => done).length,
    plays: sum(episodes.map(({ plays }) => plays)),
    minutesWatched: sum(episodes.map(({ minutesWatched }) => minutesWatched)),
    minutesLeft: sum(episodes.filter(({ done }) => !done).map(({ runtime }) => runtime)),
    episodes: episodes.map(({ episode: _, ...data }) => data),
    upcoming: upcoming.map(({ number, title, firstAired, streamsOn }) => ({ number, title, firstAired, streamsOn })),
  });

  const all = seasons.flatMap(({ episodes }) => episodes);
  const last = all.reduce<Episode | undefined>(
    (found, episode) => (episode.at && (!found?.at || episode.at > found.at) ? episode : found),
    undefined,
  );
  const rows = seasons.map(toSeason);
  const doneIds = new Set(all.flatMap(({ episode, done }) => (done ? [episode.id] : [])));

  return {
    show,
    aired: all.length,
    completed: sum(rows.map(({ completed }) => completed)),
    plays: sum(rows.map(({ plays }) => plays)),
    minutesWatched: sum(rows.map(({ minutesWatched }) => minutesWatched)),
    minutesLeft: sum(rows.map(({ minutesLeft }) => minutesLeft)),
    exact: true,
    lastAt: last?.at,
    resetAt,
    droppedAt,
    detail: {
      seasons: rows,
      hidden: counted.filter(isHidden).map(toSeason),
      next: nextEpisode({
        episodes: all.map(({ episode }) => episode),
        done: ({ id }) => doneIds.has(id),
        latest: last?.episode.id,
        useLastActivity,
      }),
      last: last?.episode,
    },
  };
}

/** One show's progress row data, exact once its catalog is loaded (see `ProgressItem`). */
export function toProgressItem(params: ToProgressItemParams): ProgressItem {
  const item = params.catalog ? fromCatalog(params, params.catalog) : fromSummary(params);
  const hidden = [...(params.hiddenSeasons ?? [])]
    .filter((number) => number > 0 || params.includeSpecials)
    .sort((a, b) => a - b);
  return hidden.length > 0 ? { ...item, hiddenSeasons: hidden } : item;
}
