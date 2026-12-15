<script lang="ts" module>
import type { ProgressItem } from './ProgressItem.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';

/** v3's `staleTime` for progress. */
const FRESH_FOR = 30 * 60_000;
let cached: { slug: string; items: readonly ProgressItem[]; at: number } | null = null;
</script>

<script
  lang="ts"
>
  import { browser } from '$app/env';
  import { untrack } from 'svelte';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import { api } from '#lib/api/api.ts';
  import { apiQueue } from '#lib/api/apiQueue.ts';
  import { apiRateLimited } from '#lib/api/apiRateLimited.ts';
  import { isApiRateLimited } from '#lib/api/isApiRateLimited.ts';
  import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
  import { toast } from '#lib/components/toast/toast.svelte.ts';
  import { loadListShows } from './loadListShows.ts';
  import { listHasType } from './readListRows.ts';
  import { overlay } from '#lib/overlay/overlay.ts';
  import type { CachedShow } from '#lib/shows/cache/CachedShow.ts';
  import { loadShowCatalog } from '#lib/shows/cache/loadShowCatalog.ts';
  import { showCache } from '#lib/shows/cache/showCache.ts';
  import type { ShowCatalog } from '#lib/shows/cache/ShowCatalog.ts';
  import type { ProfileUser } from '#lib/users/ProfileUser.ts';
  import { isAiredUndercounted } from './filterProgress.ts';
  import { loadDroppedShows } from './loadDroppedShows.ts';
  import { loadNitroProgress } from './loadNitroProgress.ts';
  import type { loadProgress } from './loadProgress.ts';
  import ProgressList from './ProgressList.svelte';
  import { toProgressItems } from './toProgressItems.ts';
  import { createRefreshSoon } from '#lib/overlay/createRefreshSoon.ts';
  import { sameContent } from './sameContent.ts';

type Props = {
  data: Awaited<ReturnType<typeof loadProgress>> & { profile: ProfileUser; user: HeaderUser | null };
};

  const { data }: Props = $props();

  const fetch = () => viewerFetch();
  /** The typed client, its requests through the shared queue. */
  const client = () => {
    const signedIn = fetch();
  return api({ fetch: (input, init) => apiQueue.run(() => signedIn(input, init)) });
  };

  const slices = $derived(overlay.slices());
  const fresh = untrack(() => cached?.slug === data.profile.slug && Date.now() - cached.at < FRESH_FOR);
  let nitro = $state.raw<readonly ProgressItem[] | null>(fresh ? cached?.items ?? null : null);
  /** Why the last read failed while nothing was on screen, for LoadFailed. */
  let failure = $state<{ readonly error: unknown } | null>(null);
  let droppedShows = $state.raw<ReadonlyMap<number, CachedShow> | undefined>();
  const catalogs = new SvelteMap<number, ShowCatalog>();
  const loading = new SvelteSet<number>();
  /** Reads in flight. */
  let reads = $state(0);

  /** Every page. A failure keeps what's on screen. */
  async function readProgress() {
    const slug = data.profile.slug;
    reads += 1;
    try {
      const items = await loadNitroProgress({
      request: (intent, page, limit) =>
        client().sync.progress.upNext.nitro({ query: { page, limit, intent } }).then((response) => {
          if (response.status === 429) apiRateLimited(response.headers.get('retry-after'));
          return response.status === 200
            ? { ok: true as const, body: response.body, headers: response.headers }
            : { ok: false as const, status: response.status };
        }),
    });
    cached = { slug, items, at: Date.now() };
    nitro = items;
    failure = null;
  } catch (error) {
    toast.error(
      isApiRateLimited(error)
        ? "Doh! Trakt's API is rate limiting your requests. Please try again later."
        : 'Doh! There was an error loading your progress.',
    );
      if (nitro === null) failure = { error };
      nitro ??= [];
    } finally {
      reads -= 1;
    }
  }

// Only in the browser: the signed-in client needs it, and on the server a failure would toast into the list every
// request shares.
if (browser && !fresh) void readProgress();

  const readProgressSoon = createRefreshSoon(readProgress);

  // A watch, rewatch or drop saved anywhere patches these slices: read the progress again, once it's first in. A slice
  // arriving late isn't a change, and one that never arrives (its read failed) doesn't hold the others back. A burst
  // reads once, and the refresh that confirms an optimistic patch holds the same content, so it reads nothing.
  let seen: readonly unknown[] | null = null;
  $effect(() => {
    const marks = [slices.watchedShows, slices.rewatching, slices.dropped];
    untrack(() => {
      if (nitro === null) return;
      const changed = seen !== null && marks.some((mark, index) => seen?.[index] !== undefined && !sameContent(mark, seen?.[index]));
      seen = marks;
      if (changed) readProgressSoon();
    });
  });

// `?list=`: the list's shows with their summaries, read once. Leaving the list, or moving to another, drops them, and
// a read that lands after it left is ignored.
let listShows = $state.raw<ReadonlyMap<number, CachedShow> | null>(null);
// Whether the list holds movies too, read alongside its shows: the band's View movies, and an empty tab's way across.
let listHasMovies = $state(false);
// A list that read fine with no shows at all, unlike filters that hide them: whether it has movies to send you to.
let listWithoutShows = $state<'movies' | 'none'>();
const listed = $derived(listShows ? new Set(listShows.keys()) : null);
$effect(() => {
  const base = data.list;
  listShows = null;
  listHasMovies = false;
  listWithoutShows = undefined;
  if (base === undefined) return;
  let current = true;
  void Promise.all([
    loadListShows({ fetch: fetch(), base }),
    listHasType({ fetch: fetch(), base, type: 'movie' }).catch(() => false),
  ])
    .then(([shows, movies]) => {
      if (!current) return;
      listHasMovies = movies;
      if (shows.size === 0) listWithoutShows = movies ? 'movies' : 'none';
      listShows = shows;
    })
    .catch(() => {
      if (!current) return;
      listShows = new Map();
      toast.error("Doh! We couldn't load that list.");
    });
    return () => {
      current = false;
    };
  });

  // One derived per slice the list reads. `slices()` is a new object on any overlay change, but an untouched slice
  // keeps its identity, so a rating or a list add elsewhere doesn't rebuild every row.
  const watchedShows = $derived(slices.watchedShows);
  const rewatching = $derived(slices.rewatching);
  const droppedSlice = $derived(slices.dropped);
  const progressHidden = $derived(slices.progressHidden);
  const hidden = $derived(slices.hidden);
  const collectedShows = $derived(slices.collectedShows);

  // The Dropped tab: summaries for any dropped show the endpoint left out, read once. Until they land the tab shimmers,
  // rather than reading empty for a moment; if the read fails, it shows the dropped shows it has.
  const droppedMissing = $derived.by(() => {
    if (data.type !== 'dropped' || !nitro || !droppedSlice) return false;
    const listed = new Set(nitro.map(({ show }) => show.id));
    return [...droppedSlice.keys()].some((id) => !listed.has(id));
  });
  let readingDropped = false;
  $effect(() => {
    if (!droppedMissing || droppedShows || readingDropped) return;
    readingDropped = true;
    void loadDroppedShows({
      request: (page, limit) => client().users.hidden.dropped({ query: { page, limit, extended: 'full' } }).then((response) => response.status === 200
        ? {
          ok: true as const,
          body: response.body,
          headers: response.headers
        }
        : { ok: false as const, status: response.status })
    }).then((shows) => droppedShows = shows).catch(() => {
      droppedShows = new Map();
      toast.error("Doh! We couldn't load your dropped shows.");
    });
});

// The clock is read on each rebuild, not once as the page opens, so an episode that aired since counts as aired.
const items = $derived(
  nitro && !(droppedMissing && !droppedShows)
    ? toProgressItems({
      type: data.type,
      nitro,
      droppedShows,
      listShows: listShows ?? undefined,
      slices: { watchedShows, rewatching, dropped: droppedSlice, progressHidden, hidden, collectedShows },
      catalogs,
      options: data.options,
      now: Date.now(),
    })
    : null,
);

  /** Reads a row's catalog once, as its seasons open or, for detailed bars, as it nears the screen (`quiet`). */
  async function need(id: number, quiet = false) {
    if (catalogs.has(id) || loading.has(id)) return;
    loading.add(id);
    try {
      catalogs.set(id, await loadShowCatalog({ id, store: showCache.catalogs, get: showCache.get }));
    } catch {
      if (!quiet) toast.error("Doh! We couldn't load this show's seasons.");
    } finally {
      loading.delete(id);
    }
  }

  // A show whose guessed counts look completed while the endpoint files it as unfinished reads its catalog at once, so
  // its counts turn exact without opening its seasons. Each is tried once, so a failed read isn't retried in a loop.
  const recounted = new SvelteSet<number>();
  $effect(() => {
    const undercounted = (items ?? []).filter(isAiredUndercounted).map(({ show }) => show.id);
    untrack(() => {
      for (const id of undercounted.filter((id) => !recounted.has(id))) {
        recounted.add(id);
        void need(id, true);
      }
    });
  });
</script>

<!--
  `/users/:id/progress(/:type)(/:sort_by/:sort_how)`, your own progress. Every show you've started comes from the
  endpoint v3's progress page reads, `/sync/progress/up_next_nitro` (`loadNitroProgress`, its `all` and `completed`
  intents together, 250 a page), with its poster, aired count and next and last episodes; the watched counts, plays and
  times come from the overlay's watches, which the whole app already loads. The whole list loads so the
  sorts, hide toggles, title search, list filter and totals all work in the browser. It's kept for 30 minutes, like
  v3, across tabs and pages, and read again once a watch, rewatch or drop changes the overlay. The overlay narrows it
  to a tab (dropped, rewatching and hidden shows), the endpoint's own reset dates standing in for rewatching until
  that slice is in; the Dropped tab reads `/users/hidden/dropped` only for dropped
  shows the endpoint leaves out. Opening a row's seasons reads that show's catalog once (cached for 12 hours); with
  Simple Progress Bars off, a part-watched show reads it as its row nears the screen, to place each episode's tick. A
  show whose guessed counts look completed while the endpoint files it as unfinished reads it at once, to recount.
-->

<ProgressList
  data={data}
  items={items}
  listed={listed}
  {listWithoutShows}
  {listHasMovies}
  loading={loading}
  reloading={reads > 0}
  onneed={need}
  onretry={failure ? readProgress : undefined}
  error={failure?.error}
/>
