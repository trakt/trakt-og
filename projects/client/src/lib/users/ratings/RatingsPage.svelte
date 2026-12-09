<script lang="ts">
import { trackDrilldowns } from '#lib/analytics/trackDrilldowns.ts';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toRatingsSeo } from '#lib/users/ratings/toRatingsSeo.ts';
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
import DividersToggle from '#lib/components/filters/DividersToggle.svelte';
import FadeHideMenu from '#lib/components/filters/FadeHideMenu.svelte';
import { type FadeHide, fadeHideOptions, matchesFadeHide } from '#lib/components/filters/fadeHide.ts';
import DayGroup from '#lib/components/history/DayGroup.svelte';
import PosterCard from '#lib/components/media/PosterCard.svelte';
import PosterGrid from '#lib/components/media/PosterGrid.svelte';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import Pagination from '#lib/components/pagination/Pagination.svelte';
import RatingLine from '#lib/components/rating/RatingLine.svelte';
import { RATING_LABELS } from '#lib/components/rating/ratingPrompt.ts';
import SectionToolbar from '#lib/components/toolbar/SectionToolbar.svelte';
import SubnavCount from '#lib/components/toolbar/SubnavCount.svelte';
import CappedCount from '#lib/components/toolbar/CappedCount.svelte';
import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
import circlePlay from '#lib/icons/regular/circle-play.svg?raw';
import clapperboard from '#lib/icons/regular/clapperboard.svg?raw';
import seasons from '#lib/icons/regular/rectangle-history.svg?raw';
import posters from '#lib/icons/regular/rectangle-vertical-history.svg?raw';
import tvRetro from '#lib/icons/regular/tv-retro.svg?raw';
import { overlay } from '#lib/overlay/overlay.ts';
import type { ProfileUser } from '#lib/users/ProfileUser.ts';
import { findAction } from '#lib/users/findAction.ts';
import { toHistoryDays } from '#lib/users/history/toHistoryCard.ts';
import type { loadRatings } from '#lib/users/ratings/loadRatings.ts';
import type { RatingCard } from '#lib/users/ratings/RatingCard.ts';
import { ratingQuery } from '#lib/users/ratings/ratingQuery.ts';
import { ratingsPath } from '#lib/users/ratings/ratingsPath.ts';
import { ratingSorts } from '#lib/users/ratings/ratingSorts.ts';
import { ratingTypes } from '#lib/users/ratings/ratingTypes.ts';
import { capitalize } from '../../utils/capitalize.ts';

const { data }: { data: Awaited<ReturnType<typeof loadRatings>> & { profile: ProfileUser; user: HeaderUser | null } } =
  $props();
const seo = $derived(toRatingsSeo({ profile: data.profile, type: data.query.type }));
const title = $derived(seo.title);
const noun = $derived(data.query.type === 'all' ? 'item' : data.query.type.replace(/s$/, ''));
const typeIcons: Record<string, string> = { episode: circlePlay, show: tvRetro, season: seasons, movie: clapperboard };
const screenshots = $derived(data.query.type === 'episodes');
let dividers = $derived(data.dividers);
let fadeHide = $derived<FadeHide>(data.fadeHide);
const fadeOptions = $derived(
  fadeHideOptions.filter((option) => ['all', 'shows', 'seasons'].includes(data.query.type) || !('showsOnly' in option)),
);
const sorts = $derived(ratingSorts[data.query.type]);
const menuSorts = $derived(withTraktSorts(Object.entries(sorts).map(([by, label]) => ({ by, label }))));
const flipped = $derived(data.query.how === 'desc');

function href(next: Partial<ReturnType<typeof ratingQuery>>) {
  const query = ratingQuery(
    [
      next.type ?? data.query.type,
      next.rating ?? data.query.rating,
      next.by ?? data.query.by,
      next.how ?? data.query.how,
    ].join('/'),
  );
  const search = new SvelteURLSearchParams(page.url.search);
  search.delete('page');
  return `/users/${data.profile.slug}/ratings${ratingsPath(query)}${search.size ? `?${search}` : ''}`;
}

// The profile owner's caption is separate from the viewer's corner badge. Reuse the rating widget's optimistic
// overlay for the owner's live changes; another user's caption never follows the viewer's rating.
function ownerRating(item: RatingCard) {
  if (!data.isSelf) return item.ownerRating;
  const viewerRating = overlay.state(item.type, item.id).rating;
  return viewerRating === undefined ? item.ownerRating : viewerRating;
}
const cards = $derived(data.cards.filter((item) => {
  const rating = ownerRating(item);
  return rating !== null && (data.query.rating === 'all' || String(rating) === data.query.rating);
}));
const days = $derived(
  cards.length === data.cards.length
    ? data.days
    : data.query.by === 'added'
    ? toHistoryDays(cards, data.datePreferences)
    : [],
);
const count = $derived(data.total - (data.cards.length - cards.length));
</script>

<!-- Canonical profile links retain the query string and OG's path sort segments. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<SeoHead {...seo} />

{#snippet card(item: RatingCard)}
  {@const state = overlay.state(item.type, item.id, item.seasonOf)}
  {@const fill = quickIconFill({ state, airedEpisodes: item.airedEpisodes, runtime: item.minutes,
    datePreferences: data.datePreferences })}
  {@const rating = ownerRating(item)}
  <PosterCard href={item.href} title={item.title} number={item.number} showTitle={item.showTitle} image={item.image} variant={item.variant}
  episodeBadge={item.episodeBadge} subtitles={item.subtitles} userRating={state.rating}
  icons={{ fill, rating: item.rating,
      ratingTarget: { type: item.type, id: item.id, title: item.title },
      watchTarget: { type: item.type, id: item.id, title: item.title, airedEpisodes: item.airedEpisodes,
        runtime: item.minutes, season: item.seasonOf },
      listLabel: item.type === 'episode' || item.type === 'season' ? 'Add to list' : 'Add to watchlist' }}
  faded={fadeHide.fade.some((id) => matchesFadeHide(id, state, fill))}>
    {#if rating !== null}<a class="rating-link" href={item.href}><RatingLine {rating} /></a>{/if}
  </PosterCard>
{/snippet}
{#snippet grid(items: readonly RatingCard[])}
  <PosterGrid columns={screenshots ? 4 : 6}>
    {#each items as item (item.key)}{@render card(item)}{/each}
  </PosterGrid>
{/snippet}

<SectionToolbar>
  {#snippet filters()}
    <Dropdown section="Media">
      {#snippet trigger()}{ratingTypes[data.query.type]}{/snippet}
      <ul>{#each Object.entries(ratingTypes) as [type, label] (type)}
        <li><a href={href({ type: ratingQuery(type).type })} aria-current={data.query.type === type ? 'page' : undefined}>{label}</a></li>
      {/each}</ul>
    </Dropdown>
    <Dropdown section="Rating">
      {#snippet trigger()}{data.query.rating === 'all' ? 'All' : `${data.query.rating} - ${RATING_LABELS[Number(data.query.rating)]}`}{/snippet}
      <ul>
        <li><a href={href({ rating: 'all' })} aria-current={data.query.rating === 'all' ? 'page' : undefined}>All Ratings</a></li>
        {#each Array.from({ length: 10 }, (_, i) => 10 - i) as rating (rating)}
          <li><a href={href({ rating: String(rating) })} aria-current={data.query.rating === String(rating) ? 'page' : undefined}>{rating} - {RATING_LABELS[rating]}</a></li>
        {/each}
      </ul>
    </Dropdown>
  {/snippet}
  {#snippet stats()}
    <!-- Capped, the star filter and sorts still work: og applies them here to the newest ratings it was sent. -->
    {#if data.depth !== null}
      <CappedCount depth={data.depth} svg={typeIcons[noun] ?? posters} signedIn={data.user !== null}
        iconShift={noun === 'show' ? 'var(--stat-tv-icon-shift)' : undefined} />
    {:else}
      <SubnavCount svg={typeIcons[noun] ?? posters} {count} {noun} tooltip={`${capitalize(noun)}s`}
        iconShift={noun === 'show' ? 'var(--stat-tv-icon-shift)' : undefined} />
    {/if}
  {/snippet}
  {#snippet summary()}
    <span class="sort">
      <Dropdown joined section="Sort">
        {#snippet trigger()}<SortLabel sort={menuSorts.find(({ by }) => by === data.query.by)} />{/snippet}
        <SortMenu sorts={menuSorts} current={data.query.by}
          href={({ by }) => href({ by: ratingQuery(`${data.query.type}/all/${by}`).by, how: 'asc' })} />
      </Dropdown>
      <!-- Every sort but Title runs newest, highest or longest first. -->
      <SortDirection joined descending={data.query.by !== 'title'}
        bind:flipped={() => flipped, (next) => goto(href({ how: next ? 'desc' : 'asc' }))} />
    </span>
    <span class="icons">
      {#if data.query.by === 'added'}<DividersToggle bind:shown={dividers} />{/if}
      <FadeHideMenu value={fadeHide} options={fadeOptions} cookie="ratings" hideOptions={[]} onchange={(next) => (fadeHide = next)} />
    </span>
  {/snippet}
</SectionToolbar>

<section class="ratings" aria-label={title} {@attach trackDrilldowns({ source: 'ratings' })}>
  <Container>
    {#if cards.length > 0}
      {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Ratings pages" />{/if}
      {#if days.length > 0 && dividers}
        {#each days as day (day.key)}<DayGroup weekday={day.weekday} date={day.date}>{@render grid(day.cards)}</DayGroup>{/each}
      {:else}
        {@render grid(cards)}
      {/if}
      {#if data.page.type === 'paginated'}<Pagination meta={data.page} label="Ratings pages" />{/if}
    {:else if data.query.rating !== 'all'}
      <EmptyState action={{ href: href({ rating: 'all' }), text: 'Show all ratings' }} />
    {:else}
      <div class="empty">
        <EmptyState action={data.isSelf ? findAction(data.query.type) : undefined} />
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
.ratings {
  display: flow-root;
  padding-block-end: var(--space-panel);
  & :global(nav) {
    margin-block: var(--line-height-computed) var(--history-pagination-end);
  }
}
.empty {
  padding-block-start: var(--empty-state-above);
}
.rating-link {
  display: block;
  color: inherit;
  text-decoration: none;
}
.rating-link:is(:hover, :focus-visible) {
  text-decoration: underline;
}
</style>
