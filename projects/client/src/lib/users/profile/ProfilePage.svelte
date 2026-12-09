<!--
  The profile page under the frame: the stat boxes, or the welcome hero on your own empty
  profile, or only the ghost profile on someone else's with nothing on it. Otherwise favorites (only when there are some), the recently watched episodes and movies, the genre and ratings charts, the most watched
  shows and movies, and the newest comments. The boxes and Most Watched load in the browser, holding their places with shimmers.
-->
<script lang="ts">
import { trackDrilldowns } from '#lib/analytics/trackDrilldowns.ts';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toProfileSeo } from '#lib/seo/pages/toProfileSeo.ts';
import { lastActivities } from '#lib/activity/lastActivities.ts';
import { viewerFetch } from '#lib/auth/viewerFetch.ts';
import type { UserStats } from '#lib/stats/userStatsSchema.ts';
import DashboardPanel from '#lib/components/dashboard/DashboardPanel.svelte';
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import LoadFailed from '#lib/components/empty/LoadFailed.svelte';
import ProfileSectionShimmer from '#lib/components/loading/ProfileSectionShimmer.svelte';
import Container from '#lib/components/container/Container.svelte';
import PosterCard from '#lib/components/media/PosterCard.svelte';
import PosterGrid from '#lib/components/media/PosterGrid.svelte';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import FavoriteCard from '#lib/components/users/FavoriteCard.svelte';
import GhostProfile from '#lib/components/users/GhostProfile.svelte';
import MostWatched from '#lib/components/users/MostWatched.svelte';
import ProfileCharts from '#lib/components/users/ProfileCharts.svelte';
import WelcomeHero from '#lib/components/users/WelcomeHero.svelte';
import clock from '#lib/icons/regular/clock.svg?raw';
import comments from '#lib/icons/regular/comments.svg?raw';
import star from '#lib/icons/regular/star.svg?raw';
import { overlay } from '#lib/overlay/overlay.ts';
import type { DatePreferences } from '#lib/settings/DatePreferences.ts';
import UserCommentWithPoster from '#lib/users/comments/UserCommentWithPoster.svelte';
import ProfileBoxStrip from '#lib/users/profile/boxes/ProfileBoxStrip.svelte';
import type { ProfileUser } from '#lib/users/ProfileUser.ts';
import { findAction } from '#lib/users/findAction.ts';
import type { loadProfile } from './loadProfile.ts';
import { type ProfilePanels, startProfilePanels } from './startProfilePanels.ts';
import type { WatchedCard } from './toProfileSummary.ts';

type Props = {
  data: Awaited<ReturnType<typeof loadProfile>> & {
    profile: ProfileUser;
    stats: UserStats | null;
    isSelf: boolean;
    user: { readonly slug: string } | null;
    datePreferences: DatePreferences;
  };
};

const { data }: Props = $props();
const user = $derived(`/users/${data.profile.slug}`);
const viewer = $derived(data.user ? { slug: data.user.slug } : null);

// The boxes and Most Watched read the whole watched lists in the browser, so the Worker never pages through them. The
// server renders their placeholders; effects only run in the browser. A fresh read for your saved panels swaps in
// later, unless a newer start has replaced this one.
const PENDING = new Promise<never>(() => {});
let started = $state.raw<ProfilePanels | null>(null);
let starts = 0;
$effect(() => {
  const { panels, profile, stats, isSelf } = data;
  const start = ++starts;
  started = panels
    ? startProfilePanels({
        profile,
        stats,
        isSelf,
        strip: panels.strip,
        prefs: panels.prefs,
        now: new Date(),
        signedIn: viewerFetch(),
        activities: lastActivities.read,
        onUpdate: (fresh) => {
          if (start === starts && started) started = { ...started, ...fresh };
        },
      })
    : null;
});
const boxes = $derived(data.panels?.strip ? (started?.boxes ?? PENDING) : null);
const mostWatchedPanel = $derived(data.panels ? (started?.mostWatched ?? PENDING) : null);
</script>

<SeoHead {...toProfileSeo({ profile: data.profile, stats: data.stats })} noindex={data.profile.isPrivate} />

{#snippet watched(card: WatchedCard)}
  {@const state = overlay.state(card.type, card.id)}
  <PosterCard
  href={card.href}
  title={card.title}
  number={card.number}
  showTitle={card.show?.text}
  image={card.image}
  variant={card.type === 'episode' ? 'screenshot' : 'poster'}
  episodeBadge={card.episodeBadge}
  subtitles={card.show ? [card.show, card.watchedDate] : [card.watchedDate]}
  userRating={state.rating}
  icons={{
      listTarget: { type: card.type, id: card.id, title: card.title },
      fill: quickIconFill({ state, datePreferences: data.datePreferences, runtime: card.runtime }),
      rating: card.rating,
      ratingTarget: { type: card.type, id: card.id, title: card.title, season: card.season },
      watchTarget: { type: card.type, id: card.id, title: card.title, runtime: card.runtime, season: card.season },
      watchNowTarget: { type: card.type, id: card.id, title: card.title, season: card.season },
      listLabel: card.type === 'episode' ? 'Add to list' : 'Add to watchlist',
    }}
/>
{/snippet}


{#snippet failed(what: string, error: unknown)}
  <Container><div class="failed"><LoadFailed {what} {error} /></div></Container>
{/snippet}

{#if boxes}
  {#await boxes}
    <ProfileSectionShimmer section="boxes" />
  {:then boxes}
    {#if boxes}<ProfileBoxStrip {boxes} />{/if}
  {:catch error}
    {@render failed('Stats', error)}
  {/await}
{:else if data.welcome}
  <WelcomeHero displayName={data.profile.displayName} named={data.profile.displayName !== data.profile.username}
  slug={data.profile.slug} />
{/if}

{#if data.ghost}
  <GhostProfile name={data.profile.displayName} />
{:else}
<!-- No favorites, no panel. -->
{#if data.favorites.length > 0}
  <DashboardPanel
  --panel-bg="var(--color-favorites-bg)"
  title="Favorites"
  icon={star}
  seeMore={{ href: `${user}/favorites`, text: 'All Favorites' }}
  drilldown={{ source: 'favorites' }}
>
  <div class="favorites" {@attach trackDrilldowns({ source: 'favorites' })}>
      {#each data.favorites as favorite (`${favorite.type}-${favorite.id}`)}<FavoriteCard {favorite} />{/each}
    </div>
</DashboardPanel>
{/if}

{#each [
  { type: 'episodes', title: 'Recently Watched Episodes', cards: data.episodes, columns: 4 },
  { type: 'movies', title: 'Recently Watched Movies', cards: data.movies, columns: 6 },
] as row (row.type)}
  <DashboardPanel
    title={row.title}
    icon={clock}
    seeMore={{ href: `${user}/history/${row.type}`, text: 'See More' }}
    drilldown={{ source: 'recently-watched' }}
  >
    {#if row.cards.length > 0}
      <div class="watched" {@attach trackDrilldowns({ source: 'watch-history' })}>
        <PosterGrid columns={row.columns}>
          {#each row.cards as card (card.key)}{@render watched(card)}{/each}
        </PosterGrid>
      </div>
    {:else}
      <div class="empty">
        <EmptyState action={data.isSelf ? findAction(row.type) : undefined} />
      </div>
    {/if}
  </DashboardPanel>
{/each}

{#if data.charts}
  <ProfileCharts genres={data.charts.genres} ratings={data.charts.ratings} slug={data.profile.slug} />
{/if}

{#if mostWatchedPanel}
  {#await mostWatchedPanel}
    <ProfileSectionShimmer section="most-watched" />
  {:then mostWatched}
    {#if mostWatched}
      <MostWatched
      {...mostWatched}
      slug={data.profile.slug}
      isSelf={data.isSelf}
      datePreferences={data.datePreferences}
    />
    {/if}
  {:catch error}
    {@render failed('Most Watched', error)}
  {/await}
{/if}

<DashboardPanel
  title="Comments"
  icon={comments}
  seeMore={{ href: `${user}/comments/all/all/added`, text: 'All Comments' }}
  drilldown={{ source: 'activity' }}
>
  {#if data.comments.length > 0}
    <div class="comments" {@attach trackDrilldowns({ source: 'activity' })}>
      {#each data.comments as row (row.comment.id)}
        <div class="comment"><UserCommentWithPoster {row} {viewer} datePreferences={data.datePreferences} /></div>
      {/each}
    </div>
  {:else}
    <div class="empty"><EmptyState /></div>
  {/if}
</DashboardPanel>
{/if}

<style>
.comments {
  margin-block-start: var(--gutter);
}

.comment {
  margin-block-end: var(--gutter);
}

.favorites {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--gutter);
  margin-block: var(--gutter) var(--space-lg-block);

  @media (max-width: 991px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    /* OG's col-sm-6: the third card hides. */
    & > :global(:nth-child(3)) {
      display: none;
    }
  }

  @media (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);

    & > :global(:nth-child(3)) {
      display: flex;
    }
  }
}

.empty {
  margin-block-start: var(--gutter);
}

.watched {
  display: contents;
}

.failed {
  padding-block: var(--gutter);
}
</style>
