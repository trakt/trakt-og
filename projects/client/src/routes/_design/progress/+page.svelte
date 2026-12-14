<!--
  The progress page as its owner sees it, on sample shows: the view toggles, each row's status menu (rewatch and drop,
  restore on Dropped) and its Seasons toggle. `?view=grid` shows the grid of next episodes, `?view=simple` the simple
  bars, `?hide=completed` hides completed shows (Finish Breaking Bad completes it, and it stays with its show card
  until the page reloads), `?watchlisted=1` turns Include Watchlisted on (Murderbot, not started, joins the list), `?type=rewatching` the
  Rewatching tab (Game of Thrones) and `?type=dropped` the Dropped tab (two of the sample shows). `?list=1` filters to a
  list's shows, `?list=2` to an empty list and `?list=3` to someone else's watchlist, each after a short wait, with the
  list's band shimmering above the rows until the list streams in, and `?state=loading` holds the progress loading for
  good. Rows start with the up-next episode and estimated counts, as the page does; opening one's seasons reads its
  catalog after a short wait (Breaking Bad has unwatched episodes in the library, Severance a season announced, and
  on Watched, The Bold and the Beautiful has seasons 7 and 8 hidden, behind the button beside its Seasons). In the
  grid, marking a card's episode watched covers its poster with the loader while the progress is read again, after a
  short wait. `?type=franchises` is the Franchises tab on sample collections (Alien has an unreleased film that the bar
  and counts leave out and an up next movie, Spider-Verse is complete with a film still to come, Toy Story is complete
  with nothing to come), `&view=grid` its grid of one poster a franchise; each row reads its movies after a short wait as it
  nears the screen, `?state=loading` holds the catalog loading and `?state=failed` shows it failing, and `&list=4` keeps only the franchises with a movie on a list (Alien and The Matrix).
-->
<script lang="ts">
import DemoToggle from '#lib/design/DemoToggle.svelte';
import { page } from '$app/state';
import { untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import Specimen from '#lib/design/Specimen.svelte';
import { overlay } from '#lib/overlay/overlay.ts';
import { progressFixture } from '#lib/users/progress/progressFixture.ts';
import FranchiseList from '#lib/users/progress/franchises/FranchiseList.svelte';
import { franchiseFixture } from '#lib/users/progress/franchises/franchiseFixture.ts';
import ProgressList from '#lib/users/progress/ProgressList.svelte';
import ProgressSeasonGrid from '#lib/users/progress/ProgressSeasonGrid.svelte';
import { toProgressRow } from '#lib/users/progress/toProgressRow.ts';
import type { ProgressListRow } from '#lib/users/progress/loadProgressListRow.ts';
import { isProgressType, type ProgressType } from '#lib/users/progress/progressTypes.ts';
import { mediaImage } from '#lib/images/mediaImage.ts';
import { PLACEHOLDER_AVATAR } from '#lib/users/placeholderAvatar.ts';
import { toProfileUser } from '#lib/users/toProfileUser.ts';

const datePreferences = { order: 'mdy', hour24: false, timeZone: 'America/Los_Angeles', weekStartDay: 0 } as const;
const now = new Date(progressFixture.now);
const profile = toProfileUser({ username: 'demo', name: 'Demo User', private: false, ids: { slug: 'demo' } });

const WAIT = 900;
const view = $derived(page.url.searchParams.get('view'));
const listId = $derived(Number.parseInt(page.url.searchParams.get('list') ?? '', 10) || undefined);
const list = $derived(
  listId === undefined ? undefined : listId === 3 ? '/users/morbus/watchlist' : `/lists/${listId}/items`,
);
const type = $derived.by<ProgressType>(() => {
  const value = page.url.searchParams.get('type') ?? '';
  return isProgressType(value) ? value : 'watched';
});
const showType = $derived(type === 'franchises' ? 'watched' : type);
const variants = [
  { label: 'List', query: '' },
  { label: 'Grid', query: '?view=grid' },
  { label: 'Simple', query: '?view=simple' },
  { label: 'Hide Completed', query: '?hide=completed' },
  { label: 'Hide Completed grid', query: '?hide=completed&view=grid' },
  { label: 'Include Watchlisted', query: '?watchlisted=1' },
  { label: 'Rewatching', query: '?type=rewatching' },
  { label: 'Dropped', query: '?type=dropped' },
  { label: 'Franchises', query: '?type=franchises' },
  { label: 'Franchises grid', query: '?type=franchises&view=grid' },
  { label: 'Franchises, Hide Completed', query: '?type=franchises&hide=completed' },
  { label: 'Franchises, Hide Not Completed', query: '?type=franchises&hide=not-completed' },
  { label: 'Franchises loading', query: '?type=franchises&state=loading' },
  { label: 'Franchises failed', query: '?type=franchises&state=failed' },
  { label: 'Franchises on a list', query: '?type=franchises&list=4' },
  { label: 'Franchises, shows-only list', query: '?type=franchises&list=1' },
  { label: "Franchises, someone's watchlist", query: '?type=franchises&list=3' },
  { label: 'On a list', query: '?list=1' },
  { label: 'Empty list', query: '?list=2' },
  { label: 'Movies-only list', query: '?list=4' },
  { label: "Someone's watchlist", query: '?list=3' },
  { label: 'Loading', query: '?state=loading' },
];
// The season list on its own: the soap's seasons 7 and 8 start hidden, and hiding or unhiding changes only this page.
const soapHidden = new SvelteSet([7, 8]);
const soapOpen = new SvelteSet<number>();
let soapShowHidden = $state(false);
const soap = $derived(toProgressRow({ item: progressFixture.soap(new Set(soapHidden)), datePreferences, now }));
const toggleSoapSeason = (season: number) => (soapOpen.has(season) ? soapOpen.delete(season) : soapOpen.add(season));
const hideCompleted = $derived(page.url.searchParams.get('hide') === 'completed');
const hideNotCompleted = $derived(page.url.searchParams.get('hide') === 'not-completed');
const pending = $derived(page.url.searchParams.get('state') === 'loading');
const failed = $derived(page.url.searchParams.get('state') === 'failed');

// Like the page: up-next comes with the progress, and a row's catalog is read as its seasons open.
const catalogs = new SvelteSet<number>();
const loading = new SvelteSet<number>();
function need(id: number) {
  if (catalogs.has(id) || loading.has(id)) return;
  loading.add(id);
  setTimeout(() => {
    loading.delete(id);
    catalogs.add(id);
  }, WAIT);
}
// Like the page: a watch reads the progress again, here a short wait that leaves the samples as they are.
const watchedShows = $derived(overlay.slices().watchedShows);
let reloading = $state(false);
let seen: unknown;
$effect(() => {
  const marks = watchedShows;
  untrack(() => {
    const changed = seen !== undefined && marks !== seen;
    seen = marks;
    if (!changed) return;
    reloading = true;
    setTimeout(() => (reloading = false), WAIT);
  });
});
// Hide Completed's Finish button: watches a sample's last episodes, as marking them would.
const finished = new SvelteSet<number>();
function finish(id: number) {
  finished.add(id);
  reloading = true;
  setTimeout(() => (reloading = false), WAIT);
}
// Watched adds the soap with two hidden seasons, for the hidden seasons button.
const fixture = (expanded: boolean) =>
  showType === 'watched'
    ? [...progressFixture.watched(expanded), progressFixture.soap(new Set([7, 8]), expanded)]
    : progressFixture[showType](expanded);
const exact = $derived(fixture(true));
const items = $derived(
  fixture(false).map((item) => {
    const full = exact.find(({ show }) => show.id === item.show.id);
    if (!full) return item;
    if (finished.has(item.show.id)) {
      return { ...item, completed: item.aired, minutesLeft: 0, next: undefined, detail: undefined };
    }
    if (catalogs.has(item.show.id)) return full;
    return { ...item, next: full.next ?? full.detail?.next, last: full.last ?? full.detail?.last };
  }),
);

// `?list=1` holds Breaking Bad and Severance, `?list=2` nothing, `?list=3` (the watchlist) every sample show, and
// `?list=4` the first Alien and Matrix movies, for the Franchises tab.
let listed = $state<ReadonlySet<number> | null>(null);
$effect(() => {
  const id = listId;
  listed = null;
  if (id === undefined) return;
  const ids =
    id === 3
      ? progressFixture.watched(false).map(({ show }) => show.id)
      : id === 1
        ? [1388, 60300]
        : id === 4
          ? [900100, 900200]
          : [];
  const timer = setTimeout(() => (listed = new Set(ids)), WAIT);
  return () => clearTimeout(timer);
});
// Sci-Fi Night (`?list=4`) is all movies, so the shows tabs find none and send you to its franchises; Prestige TV
// (`?list=1`) holds no movies, so Franchises sends you back; the watchlist holds both (the first Alien too), so each
// tab's band links to the other; and Someday holds neither.
const showListed = $derived(listId === 4 && listed ? new Set<number>() : listed);
const listWithoutShows = $derived<'movies' | 'none' | undefined>(
  showListed?.size === 0 ? (listId === 4 ? 'movies' : 'none') : undefined,
);
const franchiseListed = $derived(
  listed === null || listId === 4 ? listed : listId === 3 ? new Set([900100]) : new Set<number>(),
);
const listWithoutMovies = $derived<'shows' | 'none' | undefined>(
  franchiseListed?.size === 0 ? (listId === 1 ? 'shows' : 'none') : undefined,
);
const listHasMovies = $derived(listed !== null && (listId === 3 || listId === 4));
const listHasShows = $derived(listed !== null && (listId === 1 || listId === 3));
// The list band's list, streamed in after a short wait like the page's; the watchlist is someone else's.
const owner = (slug: string, name: string) => ({ slug, name, href: `/users/${slug}`, avatar: PLACEHOLDER_AVATAR, vip: null });
function sampleRow(id: number): ProgressListRow {
  const posters = progressFixture.watched(false)
    .filter(({ show }) => id === 3 || (id === 1 && [1388, 60300].includes(show.id)))
    .map(({ show }) => ({ title: show.title, image: mediaImage({ type: 'show', id: show.id, slot: 'poster', size: 'thumb' }) }));
  if (id === 3) return { href: '/users/morbus/watchlist', name: 'Watchlist', owner: owner('morbus', 'Morbus Iff'), posters };
  const [slug, name] = id === 1 ? ['prestige-tv', 'Prestige TV'] : id === 4 ? ['sci-fi-night', 'Sci-Fi Night'] : ['someday', 'Someday'];
  return { href: `/users/demo/lists/${slug}`, name, owner: owner('demo', 'Demo User'), posters };
}
const listRow = $derived(
  listId === undefined
    ? undefined
    : new Promise<ProgressListRow | null>((resolve) => setTimeout(() => resolve(sampleRow(listId)), WAIT)),
);
const data = $derived({
  type: showType,
  sort: { by: 'added', how: 'asc' as const, supported: true },
  franchiseSort: { by: 'recent' as const, how: 'desc' as const },
  hide: hideCompleted ? ['completed' as const] : hideNotCompleted ? ['not-completed' as const] : [],
  grid: view === 'grid',
  simple: view === 'simple',
  includeWatchlisted: page.url.searchParams.has('watchlisted'),
  terms: '',
  list,
  shows: undefined,
  listRow,
  page: 1,
  options: { includeSpecials: false, useLastActivity: false },
  datePreferences,
  profile,
  user: page.data.user,
});
</script>

<!-- The variants only change this page's query, so resolve() has nothing to add. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<Specimen title="Progress list" bleed
  note="The status dropdown groups Shows (Watching, Rewatching, Dropped) and Movies (Franchises). Open a row's seasons to see them shimmer while they load. A row's next episode card carries its air date over the title, and signed in, a show or episode you rated gets your rating in its card's corner. Loading holds the shimmering rows; the list variants show them under the band naming the list, then the filtered rows. A list with nothing for the tab says so and points across: a movies-only list to its franchises, a shows-only list back to its show progress.">
  <nav class="variants" aria-label="Progress variants">
    {#each variants as variant (variant.label)}
      <a href="{page.url.pathname}{variant.query}" aria-current={page.url.search === variant.query ? 'page' : undefined}>
        {variant.label}
      </a>
    {/each}
  </nav>
  {#if hideCompleted}
    <p class="finish">
      <button type="button" disabled={finished.has(1388)} onclick={() => finish(1388)}>Finish Breaking Bad</button>
    </p>
  {/if}
  {#if type === 'franchises'}
    <FranchiseList data={{ ...data, sort: data.franchiseSort }}
      franchises={pending || failed ? null : franchiseFixture.franchises}
      listed={listId === undefined ? undefined : franchiseListed} {listWithoutMovies} {listHasShows}
      onretry={failed ? () => undefined : undefined} watched={franchiseFixture.plays}
      readMovies={(id) => new Promise((resolve) => setTimeout(() => resolve(franchiseFixture.movies(id)), WAIT))}
      now={new Date(franchiseFixture.now)} />
  {:else}
    <ProgressList {data} items={pending ? null : items} listed={showListed} {listWithoutShows} {listHasMovies}
      {loading} {reloading}
      onneed={need} {now} />
  {/if}
</Specimen>

<Specimen title="Season list"
  note="An open row's seasons. The ••• after a name hides that season, it and every later one, or every one after it. The row's hidden seasons button (the toggle here) puts the hidden ones back in their place, dimmed and tagged, where their ••• unhides them. Here a hide changes only this demo; on the page it writes, updates the row at once and toasts with Undo (see Popups).">
  <div class="knob"><DemoToggle bind:checked={soapShowHidden}>Show hidden seasons</DemoToggle></div>
  <ProgressSeasonGrid seasons={soap.seasons ?? []} hidden={soap.hiddenSeasons ?? []} showHidden={soapShowHidden}
    id={soap.id}
    expanded={(season) => soapOpen.has(season)} ontoggle={toggleSoapSeason} simple={false} {datePreferences}
    onhide={(seasons) => seasons.forEach((season) => soapHidden.add(season))}
    onunhide={(seasons) => seasons.forEach((season) => soapHidden.delete(season))} />
</Specimen>

<style>
.knob {
  margin-block-end: var(--space-sm-block);
}

.variants,
.finish {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-sm-inline);
  padding: 0 var(--design-canvas-padding) var(--gutter);

  & :is(a, button) {
    padding: var(--space-xs-block) var(--space-base-inline);
    border: 0;
    border-radius: var(--radius-round);
    background: none;
    box-shadow: inset 0 0 0 1px var(--color-link-button-line);
    color: inherit;
    font-family: var(--font-headings);
    font-size: var(--font-size-small);
    font-weight: var(--font-weight-headings);
    text-decoration: none;
    cursor: pointer;

    &:hover {
      background-color: var(--color-link-button-hover);
    }

    &[aria-current='page'] {
      background-color: var(--brand-primary);
      box-shadow: none;
      color: var(--color-text-inverse);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }
}

.finish {
  margin: 0;
}
</style>
