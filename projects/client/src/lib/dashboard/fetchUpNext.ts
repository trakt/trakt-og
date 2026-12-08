import type { api } from '../api/api.ts';
import type { OnDeckItem } from '../components/media/OnDeckItem.ts';
import { toOnDeckItem } from '../progress/toOnDeckItem.ts';
import type { UpNextEntry } from '../progress/UpNextEntry.ts';
import type { DashboardSettings } from './DashboardSettings.ts';
import { fetchSeasonPosters } from './fetchSeasonPosters.ts';
import { fetchWholeShowProgress } from './fetchWholeShowProgress.ts';
import { sortUpNext } from './sortUpNext.ts';
import { toDashboardSettings } from './toDashboardSettings.ts';
import { upNextSorts } from './upNextSorts.ts';

type Client = ReturnType<typeof api>;

type FetchUpNextParams = {
  api: Client;
  /** The viewer's slug, for the progress links. */
  username: string;
  /** The viewer's Up Next settings. Left out, OG's defaults. */
  settings?: DashboardSettings['upNext'];
  /** For the public season posters, which go without the token. Left out, the global fetch. */
  fetch?: typeof globalThis.fetch;
  /** The ticks read so far, so a show whose progress hasn't moved isn't read again. Left out, every show is read. */
  ticks?: UpNextTicks;
};

/** Each show's ticks by its Trakt id, with the progress they were read at. */
export type UpNextTicks = Map<number, { readonly progress: string; readonly ticks: readonly boolean[] }>;

type Query = { sort_by: string; sort_how: 'asc' | 'desc'; limit: number; watchnow?: 'favorites' };

/** OG's dashboard shows up to three rows of six. */
const LIMIT = 18;
/**
 * The sorts og applies itself read the worker's default page instead, so the order is exact for anyone with up to 100
 * shows in progress. Leaving the unstarted shows out reads it too, so they don't eat into the 18.
 */
const SORTED_LIMIT = 100;

const flip = (how: 'asc' | 'desc') => (how === 'asc' ? 'desc' : 'asc');

/**
 * A watchlisted show you haven't started: the endpoint lists them beside the ones you have, and those are the only
 * unstarted ones it lists. A rewatch counts only its current run, so one just restarted stays.
 */
const isUnstarted = ({ progress }: UpNextEntry) => !progress.reset_at && progress.completed === 0;

function request({ sort, favorites, includeWatchlisted }: DashboardSettings['upNext']): {
  query: Query;
  sorted: boolean;
} {
  const option = upNextSorts.find(({ by }) => by === sort.by);
  const worker = option && 'worker' in option ? option.worker : undefined;
  const order = worker
    ? { sort_by: worker.by, sort_how: worker.invert ? flip(sort.how) : sort.how }
    : { sort_by: 'default', sort_how: 'desc' as const };
  const limit = worker && includeWatchlisted ? LIMIT : SORTED_LIMIT;

  return {
    query: { ...order, limit, ...(favorites > 0 && { watchnow: 'favorites' as const }) },
    sorted: !worker,
  };
}

async function upNext(client: Client, query: Query): Promise<readonly UpNextEntry[]> {
  // The nitro route, as trakt-web reads it. The worker serves it full, and its `watchnow` filter is typed.
  const response = await client.sync.progress.upNext.nitro({ query: { intent: 'all', ...query } });
  if (response.status !== 200) throw new Error(`Up Next failed with ${response.status}`);

  return response.body;
}

/**
 * OG's exact progress bar has a tick per aired episode, filled when watched, which only a show's own progress has.
 * A rewatch counts only the current run, which that doesn't say, so it keeps the plain bar. A failure does too.
 */
export async function fetchUpNextTicks(client: Client, entry: UpNextEntry): Promise<readonly boolean[] | undefined> {
  if (entry.progress.reset_at) return undefined;

  const response = await client.shows.progress
    .watched({ params: { id: String(entry.show.ids.trakt) }, query: {} })
    .catch(() => null);
  if (response?.status !== 200) return undefined;

  return response.body.seasons.flatMap((season) => season.episodes.map(({ completed }) => completed));
}

const progressOf = ({ progress }: UpNextEntry) =>
  JSON.stringify([progress.aired, progress.completed, progress.last_watched_at, progress.next_episode]);

async function keptTicks(client: Client, entry: UpNextEntry, kept: UpNextTicks) {
  const progress = progressOf(entry);
  const known = kept.get(entry.show.ids.trakt);
  if (known?.progress === progress) return known.ticks;

  const ticks = await fetchUpNextTicks(client, entry);
  if (ticks) kept.set(entry.show.ids.trakt, { progress, ticks });
  return ticks;
}

/**
 * The viewer's Up Next cards in their saved sort. The endpoint always answers for the token's owner. With
 * "only favorites", only shows streaming on their favorite services. Unstarted watchlisted shows only with Progress's
 * Include Watchlisted on. A rewatch needs the whole show's progress too,
 * which each rewatched show fetches on its own. OG's exact progress bars need each show's progress, and the season
 * poster setting each show's seasons; those requests run only with those settings.
 */
export async function fetchUpNext({
  api: client,
  username,
  settings = toDashboardSettings({ settings: null }).upNext,
  fetch = globalThis.fetch,
  ticks: kept,
}: FetchUpNextParams): Promise<readonly OnDeckItem[]> {
  const { query, sorted } = request(settings);
  const fetched = (await upNext(client, query)).filter(
    (entry) => entry.progress.next_episode && (settings.includeWatchlisted || !isUnstarted(entry)),
  );
  const entries = (sorted ? sortUpNext({ entries: fetched, ...settings.sort }) : fetched).slice(0, LIMIT);
  const episodes = entries.flatMap(({ show, progress }) =>
    progress.next_episode ? [{ showId: show.ids.trakt, season: progress.next_episode.season }] : [],
  );

  const [lifetime, posterFor, showTicks] = await Promise.all([
    Promise.all(
      entries.map((entry) =>
        entry.progress.reset_at ? fetchWholeShowProgress(client, entry.show.ids.trakt) : undefined,
      ),
    ),
    settings.poster === 'season' ? fetchSeasonPosters({ fetch, episodes }) : undefined,
    settings.simpleProgress
      ? []
      : Promise.all(entries.map((entry) => (kept ? keptTicks(client, entry, kept) : fetchUpNextTicks(client, entry)))),
  ]);

  return entries.flatMap((entry, i) => {
    const season = entry.progress.next_episode?.season;
    const item = toOnDeckItem({
      entry,
      lifetime: lifetime.at(i),
      username,
      seasonPoster: season === undefined ? undefined : posterFor?.(entry.show.ids.trakt, season),
      ticks: showTicks.at(i),
    });
    return item ? [item] : [];
  });
}
