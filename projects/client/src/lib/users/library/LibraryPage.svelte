<!--
  `/users/:id/library(/:type)(/:sort_by/:sort_how)` under the profile frame: the subnav
  with the type dropdown, date range, counter, sort and filter icons, then the owned items as
  poster cards, under day dividers on Added Date. The owner sees each item's metadata in the library icon's tooltip.
-->
<script lang="ts">
import { trackDrilldowns } from '#lib/analytics/trackDrilldowns.ts';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toLibrarySeo } from '#lib/users/library/toLibrarySeo.ts';
import { SvelteURLSearchParams } from 'svelte/reactivity';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import Container from '#lib/components/container/Container.svelte';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import SortLabel from '#lib/components/sort/SortLabel.svelte';
import SortMenu from '#lib/components/sort/SortMenu.svelte';
import { withTraktSorts } from '#lib/components/sort/sortMenu.ts';
import SortDirection from '#lib/components/dropdown/SortDirection.svelte';
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import CappedCount from '#lib/components/toolbar/CappedCount.svelte';
import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
import DateRangeFilter from '#lib/components/filters/DateRangeFilter.svelte';
import DividersToggle from '#lib/components/filters/DividersToggle.svelte';
import FadeHideMenu from '#lib/components/filters/FadeHideMenu.svelte';
import { type FadeHide, fadeHideOptions, matchesFadeHide } from '#lib/components/filters/fadeHide.ts';
import DayGroup from '#lib/components/history/DayGroup.svelte';
import PosterCard from '#lib/components/media/PosterCard.svelte';
import PosterGrid from '#lib/components/media/PosterGrid.svelte';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import Pagination from '#lib/components/pagination/Pagination.svelte';
import SectionToolbar from '#lib/components/toolbar/SectionToolbar.svelte';
import SubnavCount from '#lib/components/toolbar/SubnavCount.svelte';
import circlePlay from '#lib/icons/regular/circle-play.svg?raw';
import clapperboard from '#lib/icons/regular/clapperboard.svg?raw';
import tvRetro from '#lib/icons/regular/tv-retro.svg?raw';
import posters from '#lib/icons/regular/rectangle-vertical-history.svg?raw';
import { overlay } from '#lib/overlay/overlay.ts';
import type { ProfileUser } from '#lib/users/ProfileUser.ts';
import { findAction } from '#lib/users/findAction.ts';
import { formatRuntime } from '#lib/utils/formatRuntime.ts';
import { historyTypes, isHistoryType } from '../history/historyTypes.ts';
import { libraryPath } from './libraryPath.ts';
import { type LibrarySort, librarySorts, sortLabels, validSort } from './librarySort.ts';
import { librarySources } from './librarySources.ts';
import type { loadLibrary } from './loadLibrary.ts';
import { toHistoryDays } from '#lib/users/history/toHistoryCard.ts';
import type { LibraryCard } from './toLibraryCard.ts';
import { capitalize } from '../../utils/capitalize.ts';

type Props = { data: Awaited<ReturnType<typeof loadLibrary>> & { profile: ProfileUser; user: HeaderUser | null } };

const { data }: Props = $props();
// The API cut someone else's library to its newest items, ignoring sorts and filters, so those controls go.
const capped = $derived(data.depth !== null);
let cards = $derived(data.cards);
const days = $derived(data.days.length ? toHistoryDays(cards, data.datePreferences) : []);
function remove(item: LibraryCard) {
  cards = cards.filter((card) => card.type !== item.type || card.id !== item.id);
}
const seo = $derived(toLibrarySeo({ profile: data.profile, type: data.type }));
const title = $derived(seo.title);
const noun = $derived(data.type === 'all' ? 'item' : data.type.replace(/s$/, ''));
const typeIcons: Record<string, string> = { episode: circlePlay, show: tvRetro, movie: clapperboard };
const base = $derived(`/users/${data.profile.slug}/library`);
const screenshots = $derived(data.type === 'episodes');
const menuSorts = $derived(withTraktSorts(librarySorts[data.type].map((by) => ({ by, label: sortLabels[by] }))));
const filtered = $derived(data.source !== 'all' || Boolean(data.range.startAt || data.range.endAt));

// OG's `library_user_path(type, sort_by, sort_how, link_params)`: the query string without the page. A sort the
// new type doesn't have falls back to Added Date, and the default sort stays out of the path.
function href(type: string, sort: LibrarySort) {
  const query = new SvelteURLSearchParams(page.url.search);
  query.delete('page');
  const path = isHistoryType(type) ? libraryPath(type, validSort(type, sort.by) ? sort : { by: 'added', how: 'asc' }) : '';
  return `${base}${path}${query.size ? `?${query}` : ''}`;
}

// The same path with only the source changed, back on page one.
function sourceHref(source: string) {
  const query = new SvelteURLSearchParams(page.url.search);
  query.delete('page');
  if (source === 'all') query.delete('source');
  else query.set('source', source);
  return `${page.url.pathname}${query.size ? `?${query}` : ''}`;
}

let dividers = $derived(data.dividers);
let fadeHide = $derived<FadeHide>(data.fadeHide);
const fadeOptions = $derived(fadeHideOptions.filter((option) => data.type === 'shows' || !('showsOnly' in option)));
const flipped = $derived(data.sort.how === 'desc');
</script>

<!-- Filter URLs keep the canonical profile slug and the query string. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<SeoHead {...seo} />

{#snippet card(item: LibraryCard)}
  {@const state = overlay.state(item.type, item.id)}
  {@const runtime = item.runtime || undefined}
  {@const fill = quickIconFill({ state, airedEpisodes: item.airedEpisodes, runtime, datePreferences: data.datePreferences })}
  <PosterCard
  href={item.href}
  title={item.title}
  number={item.number}
  showTitle={item.showTitle}
  image={item.image}
  variant={item.variant}
  episodeBadge={item.episodeBadge}
  subtitles={item.subtitles}
  userRating={state.rating}
  icons={{
        fill,
        rating: item.rating,
        ratingTarget: { type: item.type, id: item.id, title: item.title },
        watchTarget: { type: item.type, id: item.id, title: item.title, airedEpisodes: item.airedEpisodes, runtime,
          season: item.season },
        onCollectionRemove: data.isSelf && item.type !== 'show' ? () => remove(item) : undefined,
        watchNow: 'play',
        listLabel: item.type === 'episode' ? 'Add to list' : 'Add to watchlist',
      }}
  faded={fadeHide.fade.some((id) => matchesFadeHide(id, state, fill))}
>
  </PosterCard>
{/snippet}

{#snippet grid(cards: readonly LibraryCard[])}
  <PosterGrid columns={screenshots ? 4 : 6}>
    {#each cards as item (`${item.type}:${item.key}`)}{@render card(item)}{/each}
  </PosterGrid>
{/snippet}

<SectionToolbar>
  {#snippet filters()}
    <Dropdown section="Media">
      {#snippet trigger()}{historyTypes[data.type]}{/snippet}
      <ul>
        {#each Object.entries(historyTypes) as [type, label] (type)}
          <li><a href={href(type, data.sort)} aria-current={data.type === type ? 'page' : undefined}>{label}</a></li>
        {/each}
      </ul>
    </Dropdown>
    {#if !capped}
    <Dropdown section="Source">
      {#snippet trigger()}{librarySources[data.source].label}{/snippet}
      <ul>
        {#each Object.entries(librarySources) as [source, { label }] (source)}
          <li><a href={sourceHref(source)} aria-current={data.source === source ? 'page' : undefined}>{label}</a></li>
        {/each}
      </ul>
    </Dropdown>
    <DateRangeFilter start={data.range.startAt} end={data.range.endAt} label="Collected At"
      datePreferences={data.datePreferences} />
    {/if}
  {/snippet}
  {#snippet stats()}
    {#if data.depth !== null}
      <CappedCount depth={data.depth} svg={typeIcons[noun] ?? posters} signedIn={data.user !== null}
        iconShift={noun === 'show' ? 'var(--stat-tv-icon-shift)' : undefined} />
    {:else}
      <SubnavCount svg={typeIcons[noun] ?? posters} count={data.total} {noun}
        tooltip={`${capitalize(noun)}s`} iconShift={noun === 'show' ? 'var(--stat-tv-icon-shift)' : undefined} />
    {/if}
  {/snippet}
  {#snippet summary()}
    {#if !capped}
    <span class="sort">
      <Dropdown joined section="Sort">
        {#snippet trigger()}<SortLabel sort={menuSorts.find(({ by }) => by === data.sort.by)}
            fallback={sortLabels[data.sort.by]} />{/snippet}
        <SortMenu sorts={menuSorts} current={data.sort.by} href={({ by }) => href(data.type, { by, how: 'asc' })} />
      </Dropdown>
      <!-- Every sort but Title runs newest, highest or longest first; the Shows route takes no sort at all. -->
      <SortDirection joined descending={data.sort.by !== 'title'} bind:flipped={
        () => flipped,
        (next) => goto(href(data.type, { by: data.sort.by, how: next ? 'desc' : 'asc' }))
      } />
    </span>
    {/if}
    <span class="icons">
      {#if data.sort.by === 'added'}<DividersToggle bind:shown={dividers} />{/if}
      <FadeHideMenu value={fadeHide} options={fadeOptions} cookie="library" hideOptions={[]}
        onchange={(next) => (fadeHide = next)} />
    </span>
  {/snippet}
</SectionToolbar>

<section class="library" aria-label={title} {@attach trackDrilldowns({ source: 'library' })}>
  <Container>
    {#if cards.length > 0}
      {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Library pages" />{/if}
      {#if days.length > 0 && dividers}
        {#each days as day (day.key)}
          <DayGroup weekday={day.weekday} date={day.date}
            runtime={data.type === 'shows' ? undefined : formatRuntime(day.runtime)}>
            {@render grid(day.cards)}
          </DayGroup>
        {/each}
      {:else}
        {@render grid(cards)}
      {/if}
      {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Library pages" />{/if}
    {:else if filtered}
      <EmptyState action={{ href: page.url.pathname, text: 'Clear filters' }} />
    {:else}
      <div class="empty">
        <EmptyState action={data.isSelf ? findAction(data.type) : undefined} />
      </div>
    {/if}
  </Container>
</section>

<style>
.sort,
.icons {
  display: flex;
  align-items: center;
}

.icons {
  gap: var(--history-icon-gap);
}

.library {
  display: flow-root;
  padding-block-end: var(--space-panel);

  /* The top pagination spacing: 20px above, the divider's own 20px below. */
  & :global(nav) {
    margin-block: var(--line-height-computed) var(--history-pagination-end);
  }
}

.empty {
  padding-block-start: var(--empty-state-above);
}
</style>
