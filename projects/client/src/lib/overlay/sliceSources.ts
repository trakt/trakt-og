import { loadHiddenProgress } from './loadHiddenProgress.ts';
import { loadHiddenShows } from './loadHiddenShows.ts';
import { collectionMetadataSchema } from '../components/collection/collectionMetadataSchema.ts';
import { librarySourcesSchema } from '../components/collection/librarySourcesSchema.ts';
import { loadFavoriteRows } from '../favorites/loadFavoriteRows.ts';
import type { LastActivitiesResponse } from '@trakt/api';
import type { OverlaySlices } from './OverlaySlices.ts';
import { loadWatchlistExtras } from './loadWatchlistExtras.ts';
import { isApiUnavailable } from '../api/isApiUnavailable.ts';
import { z } from 'zod/v4';
import { readableRows } from '../api/readableRows.ts';
import { pickerCatalogSchema } from '../components/lists/pickerCatalogSchema.ts';
import type { ListLabel } from './ListLabel.ts';
import { toListMembership } from './listMembership.ts';

/** GETs an API path (`/sync/...`) with the user's token. */
export type ApiGet = (path: string) => Promise<Response>;

type SliceSource<K extends keyof OverlaySlices> = {
  /** The `last_activities` timestamps that move when this slice changes, joined into one comparable key. */
  activity: (activities: LastActivitiesResponse) => string;
  load: (get: ApiGet) => Promise<OverlaySlices[K]>;
};

const ids = z.object({ ids: z.object({ trakt: z.number() }) });
const typedItemSchema = z.object({
  type: z.string(),
  movie: ids.nullish(),
  show: ids.nullish(),
  season: ids.nullish(),
  episode: ids.nullish(),
});
type TypedItem = z.infer<typeof typedItemSchema>;
const watchedShowsSchema = z.record(z.string(), z.record(z.string(), z.record(z.string(), z.array(z.string()))));
type WatchedShowsMinimal = z.infer<typeof watchedShowsSchema>;

const TYPED_KEYS = ['movie', 'show', 'season', 'episode'] as const;

// The worker's page cap.
const PAGE_LIMIT = 250;
// Shows per page once `limit=all` hits the 99,000-episode guard.
const WATCHED_SHOWS_PAGE = 500;

type GetJsonParams<T> = { get: ApiGet; path: string; schema: z.ZodType<T> };

/** A failed request or a body that doesn't match `schema` throws, so the slice keeps its previous copy. */
async function getJson<T>({ get, path, schema }: GetJsonParams<T>): Promise<{ body: T; pageCount: number }> {
  const response = await get(path);
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);

  return {
    body: schema.parse(await response.json()),
    pageCount: Number(response.headers.get('X-Pagination-Page-Count') ?? 1),
  };
}

/**
 * Every page of a paginated array endpoint, each row parsed with `schema` and the unreadable ones skipped. Later pages
 * are fetched in parallel.
 */
async function getPages<T>({ get, path, schema }: GetJsonParams<T>): Promise<T[]> {
  const rows = readableRows(schema);
  const first = await getJson({ get, path, schema: rows });
  const separator = path.includes('?') ? '&' : '?';
  const rest = await Promise.all(
    Array.from({ length: first.pageCount - 1 }, (_, i) =>
      getJson({ get, path: `${path}${separator}page=${i + 2}`, schema: rows }),
    ),
  );

  return [first, ...rest].flatMap(({ body }) => body);
}

function idOf(item: TypedItem): number | undefined {
  const key = TYPED_KEYS.find((type) => type === item.type);
  return key ? item[key]?.ids.trakt : undefined;
}

function idsOfType(items: readonly TypedItem[], type: string): ReadonlySet<number> {
  return new Set(
    items
      .filter((item) => item.type === type)
      .map(idOf)
      .filter((id) => id !== undefined),
  );
}

/** The movie and show watchlists from v2, for a client ID that may not call v3's minimal one. */
async function watchlistMedia(get: ApiGet) {
  const [movies, shows] = await Promise.all(
    (['movies', 'shows'] as const).map((type) =>
      getPages({ get, path: `/sync/watchlist/${type}?limit=${PAGE_LIMIT}`, schema: typedItemSchema }),
    ),
  );
  return { movie: idsOfType(movies ?? [], 'movie'), show: idsOfType(shows ?? [], 'show') };
}

/** The viewer's own and collaborative lists: v3 in one read, or v2's two for a client ID that may not call v3. */
async function listLabels(get: ApiGet): Promise<ListLabel[]> {
  const v3 = await get('/v3/users/me/lists');
  if (!isApiUnavailable(v3)) {
    if (!v3.ok) throw new Error(`/v3/users/me/lists returned ${v3.status}`);
    return pickerCatalogSchema
      .parse(await v3.json())
      .map(({ id, name, type }) => ({ id, name, collaboration: type === 'collaborative' }));
  }

  const schema = readableRows(ids.extend({ name: z.string() }));
  const [own, shared] = await Promise.all([
    getJson({ get, path: '/users/me/lists', schema }),
    getJson({ get, path: '/users/me/lists/collaborations', schema }),
  ]);
  const label = (collaboration: boolean) => (list: z.infer<typeof schema>[number]) => ({
    id: list.ids.trakt,
    name: list.name,
    collaboration,
  });
  return [...own.body.map(label(false)), ...shared.body.map(label(true))];
}

function byNumericKey<T>(record: Record<string, T>): ReadonlyMap<number, T> {
  return new Map(Object.entries(record).map(([key, value]) => [Number(key), value]));
}

// Season keys come back as `<season id>|<season number>` with `season_numbers=true`.
function toWatchedShows(pages: readonly WatchedShowsMinimal[]): OverlaySlices['watchedShows'] {
  return new Map(
    pages.flatMap((page) =>
      Object.entries(page).map(([showId, seasons]) => [
        Number(showId),
        new Map(
          Object.entries(seasons).map(([key, episodes]) => [Number(key.split('|').at(1)), byNumericKey(episodes)]),
        ),
      ]),
    ),
  );
}

async function watchedShowPages(get: ApiGet, page = 1): Promise<WatchedShowsMinimal[]> {
  const path = `/sync/watched/shows?extended=min&season_numbers=true&limit=${WATCHED_SHOWS_PAGE}&page=${page}`;
  const { body } = await getJson({ get, path, schema: watchedShowsSchema });
  if (Object.keys(body).length < WATCHED_SHOWS_PAGE) return [body];

  return [body, ...(await watchedShowPages(get, page + 1))];
}

async function loadWatchedShows(get: ApiGet): Promise<OverlaySlices['watchedShows']> {
  const path = '/sync/watched/shows?extended=min&season_numbers=true&limit=all';
  const response = await get(path);
  // Over 99,000 unique episodes the worker refuses `limit=all` and asks for pages.
  if (response.status === 413) return toWatchedShows(await watchedShowPages(get));
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);

  return toWatchedShows([watchedShowsSchema.parse(await response.json())]);
}

const join = (...timestamps: (string | undefined)[]) => timestamps.join('|');

/** How each slice is fetched, and which `last_activities` fields invalidate it. */
export const sliceSources: { [K in keyof OverlaySlices]: SliceSource<K> } = {
  watchedMovies: {
    activity: (a) => join(a.movies?.watched_at),
    load: async (get) => {
      const { body } = await getJson({
        get,
        path: '/sync/watched/movies?extended=min&limit=all',
        schema: z.record(z.string(), z.array(z.string())),
      });
      return byNumericKey(body);
    },
  },
  watchedShows: {
    activity: (a) => join(a.episodes?.watched_at, a.shows?.hidden_at),
    load: loadWatchedShows,
  },
  rewatching: {
    activity: (a) => `${join(a.episodes?.watched_at, a.shows?.hidden_at)}|dates-v1`,
    load: (get) => loadHiddenShows(get, 'progress_watched_reset'),
  },
  collectedMovies: {
    activity: (a) => `${join(a.movies?.collected_at)}|metadata-v1|sources-v1`,
    load: async (get) => {
      const rows = await getPages({
        get,
        path: `/sync/collection/movies?extended=metadata,available_on&limit=${PAGE_LIMIT}`,
        schema: z.object({
          movie: ids,
          collected_at: z.string(),
          metadata: collectionMetadataSchema.nullish(),
          available_on: librarySourcesSchema,
        }),
      });
      return new Map(
        rows.map((row) => [
          row.movie.ids.trakt,
          {
            at: row.collected_at,
            metadata: row.metadata ?? undefined,
            sources: row.available_on.length ? row.available_on : undefined,
          },
        ]),
      );
    },
  },
  collectedShows: {
    activity: (a) => `${join(a.episodes?.collected_at)}|metadata-v1`,
    load: async (get) => {
      const rows = await getPages({
        get,
        path: `/sync/collection/shows?extended=metadata&limit=${PAGE_LIMIT}`,
        schema: z.object({
          show: ids,
          seasons: z.array(
            z.object({
              number: z.number(),
              episodes: z.array(
                z.object({
                  number: z.number(),
                  collected_at: z.string(),
                  ids: z.object({ trakt: z.number() }).nullish(),
                  metadata: collectionMetadataSchema.nullish(),
                }),
              ),
            }),
          ),
        }),
      });
      return new Map(
        rows.map(({ show, seasons }) => [
          show.ids.trakt,
          new Map(
            seasons.map((season) => [
              season.number,
              new Map(
                season.episodes.map((episode) => [
                  episode.number,
                  {
                    at: episode.collected_at,
                    id: episode.ids?.trakt,
                    metadata: episode.metadata ?? undefined,
                  },
                ]),
              ),
            ]),
          ),
        ]),
      );
    },
  },
  // The shows route sends no episode ids or sources, so synced episodes come from the minimal route.
  syncedEpisodes: {
    activity: (a) => `${join(a.episodes?.collected_at)}|synced-v1`,
    load: async (get) => {
      const { body } = await getJson({
        get,
        path: '/sync/collection/minimal/shows?available_on=digital&season_numbers=true',
        schema: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.string()))),
      });
      return new Map(
        Object.entries(body).map(([showId, seasons]) => [
          Number(showId),
          new Map(
            Object.entries(seasons).map(([key, episodes]) => [
              Number(key.split('|').at(1)),
              new Map(
                Object.entries(episodes).map(([episodeId, value]) => [
                  Number(episodeId),
                  librarySourcesSchema.parse([{ name: value.split('|').at(1) ?? '' }]),
                ]),
              ),
            ]),
          ),
        ]),
      );
    },
  },
  ratings: {
    activity: (a) => join(a.movies?.rated_at, a.shows?.rated_at, a.seasons?.rated_at, a.episodes?.rated_at),
    load: async (get) => {
      const items = await getPages({
        get,
        path: '/sync/ratings',
        schema: typedItemSchema.extend({ rating: z.number() }),
      });
      const ofType = (type: string) =>
        new Map(
          items
            .filter((item) => item.type === type)
            .flatMap((item) => {
              const id = idOf(item);
              return id === undefined ? [] : [[id, item.rating] as const];
            }),
        );
      return { movie: ofType('movie'), show: ofType('show'), season: ofType('season'), episode: ofType('episode') };
    },
  },
  watchlist: {
    // Refetch older movie/show-only caches once to include seasons and episodes.
    activity: (a) =>
      `${join(
        a.watchlist?.updated_at,
        a.movies?.watchlisted_at,
        a.shows?.watchlisted_at,
        a.seasons?.watchlisted_at,
        a.episodes?.watchlisted_at,
      )}|types-v2`,
    load: async (get) => {
      const [response, extras] = await Promise.all([get('/v3/users/me/watchlist/minimal'), loadWatchlistExtras(get)]);
      if (isApiUnavailable(response)) return { ...(await watchlistMedia(get)), ...extras };
      if (!response.ok) throw new Error('Watchlist unavailable');
      const body = z.object({ movies: z.array(z.number()), shows: z.array(z.number()) }).parse(await response.json());
      return { movie: new Set(body.movies), show: new Set(body.shows), ...extras };
    },
  },
  favorites: {
    // Bumped to refetch older caches once, for the dates and then the notes.
    activity: (a) => `${join(a.favorites?.updated_at, a.movies?.favorited_at, a.shows?.favorited_at)}|notes-v1`,
    load: async (get) => {
      const items = await loadFavoriteRows(get);
      const dates = (type: 'movie' | 'show') =>
        new Map(
          items.flatMap((item) => {
            if (item.type !== type || !item.listed_at) return [];
            const id = item.type === 'movie' ? item.movie.ids.trakt : item.show.ids.trakt;
            return [[id, item.listed_at] as const];
          }),
        );
      const notes = (type: 'movie' | 'show') =>
        new Map(
          items.flatMap((item) => {
            if (item.type !== type) return [];
            const id = item.type === 'movie' ? item.movie.ids.trakt : item.show.ids.trakt;
            return [[id, { id: item.id, text: item.notes ?? '' }] as const];
          }),
        );
      return {
        movie: idsOfType(items, 'movie'),
        show: idsOfType(items, 'show'),
        dates: { movie: dates('movie'), show: dates('show') },
        notes: { movie: notes('movie'), show: notes('show') },
      };
    },
  },
  dropped: {
    activity: (a) => `${join(a.shows?.dropped_at)}|dates-v1`,
    load: (get) => loadHiddenShows(get, 'dropped'),
  },
  progressHidden: {
    activity: (a) => `${join(a.shows?.hidden_at, a.seasons?.hidden_at)}|aired-v1`,
    load: async (get) => {
      const [watched, collected] = await Promise.all([
        loadHiddenProgress(get, 'progress_watched'),
        loadHiddenProgress(get, 'progress_collected'),
      ]);
      return { watched, collected };
    },
  },
  hidden: {
    activity: () => 'session',
    load: () => Promise.resolve(new Map()),
  },
  likedLists: {
    activity: (a) => join(a.lists?.liked_at),
    load: async (get) => {
      const likes = await getPages({
        get,
        path: `/users/me/likes/lists?limit=${PAGE_LIMIT}`,
        schema: z.object({ list: ids }),
      });
      return new Set(likes.map(({ list }) => list.ids.trakt));
    },
  },
  network: {
    activity: (a) => join(a.account?.following_at, a.account?.followed_at),
    load: async (get) => {
      const slugs = async (type: 'following' | 'followers') => {
        const rows = await getPages({
          get,
          path: `/users/me/${type}?limit=${PAGE_LIMIT}`,
          schema: z.object({ user: z.object({ ids: z.object({ slug: z.string().nullish() }) }) }),
        });
        return new Set(rows.map(({ user }) => user.ids.slug).filter((slug) => typeof slug === 'string'));
      };
      const [following, followers] = await Promise.all([slugs('following'), slugs('followers')]);
      return { following, followers };
    },
  },
  listMembership: {
    activity: (a) => join(a.lists?.updated_at, a.collaborations?.updated_at),
    load: async (get) => {
      // Own and collaborative lists come back without items, so membership costs one request per list.
      const lists = await listLabels(get);
      return toListMembership(
        await Promise.all(
          lists.map(async (list) => {
            const rows = await getPages({
              get,
              path: `/lists/${list.id}/items?limit=${PAGE_LIMIT}`,
              schema: typedItemSchema,
            });
            const items = rows.flatMap((item) => {
              const id = idOf(item);
              return id === undefined ? [] : [{ type: item.type, id }];
            });
            return { ...list, items };
          }),
        ),
      );
    },
  },
};
