<!-- The show summary (`/shows/:id`): the media frame filled with one show, its recent episodes and its seasons. -->
<script lang="ts">
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toShowSeo } from '#lib/seo/pages/toShowSeo.ts';
import { newComment } from '#lib/components/comments/newComment.svelte.ts';
import { gifArtContext } from '#lib/components/comments/gif/gifArtContext.ts';
import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
import { overlay } from '#lib/overlay/overlay.ts';
import FanartHeader from '#lib/components/media/FanartHeader.svelte';
import PageExtras from '#lib/extras/PageExtras.svelte';
import NewCommentForm from '#lib/components/comments/NewCommentForm.svelte';
import ActionButtons from '#lib/components/summary/ActionButtons.svelte';
import ActivityTabs from '#lib/components/summary/ActivityTabs.svelte';
import ActorsStrip from '#lib/components/summary/ActorsStrip.svelte';
import CommentsPreview from '#lib/components/summary/CommentsPreview.svelte';
import ExternalLinks from '#lib/components/summary/ExternalLinks.svelte';
import MediaTools from '#lib/components/summary/MediaTools.svelte';
import LazySection from '#lib/components/summary/LazySection.svelte';
import SummarySectionShimmer from '#lib/components/loading/SummarySectionShimmer.svelte';
import ListsPreview from '#lib/components/summary/ListsPreview.svelte';
import RatingsStrip from '#lib/components/summary/RatingsStrip.svelte';
import RelatedItems from '#lib/components/summary/RelatedItems.svelte';
import SectionNav from '#lib/components/summary/SectionNav.svelte';
import SentimentSection from '#lib/components/summary/SentimentSection.svelte';
import { verdictIcon } from '#lib/sentiment/verdictIcon.ts';
import SummaryFrame from '#lib/components/summary/SummaryFrame.svelte';
import SummaryPoster from '#lib/components/summary/SummaryPoster.svelte';
import SummaryTitle from '#lib/components/summary/SummaryTitle.svelte';
import VideosRail from '#lib/components/summary/VideosRail.svelte';
import WatchNow from '#lib/components/watchnow/WatchNow.svelte';
import type { DatePreferences } from '#lib/settings/DatePreferences.ts';
import { browserSectionsClient } from '#lib/summary/browserSectionsClient.ts';
import { countLabel } from '#lib/utils/countLabel.ts';
import { createViewerShowProgress } from './createViewerShowProgress.svelte.ts';
import { fetchGuestStars } from './fetchGuestStars.ts';
import type { loadShow } from './loadShow.ts';
import RecentEpisodes from './RecentEpisodes.svelte';
import SeasonsGrid from './SeasonsGrid.svelte';
import ShowDetails from './ShowDetails.svelte';

type Props = {
  data: Awaited<ReturnType<typeof loadShow>> & { user: HeaderUser | null; datePreferences: DatePreferences };
};

const { data }: Props = $props();
const show = $derived(data.show);
// A signed-in viewer's progress comes from the browser; until then Up Next holds its place.
const viewerProgress = createViewerShowProgress(() => ({
  showId: show.id,
  base: show.progressBase,
  datePreferences: data.datePreferences,
}));
const progress = $derived(viewerProgress.view);
const recent = $derived(progress?.recent ?? show.recent);
const parental = $derived({ page: `${show.href}/parental-guide`, guide: data.parentalGuide });
const awards = $derived(data.awards ? { ...data.awards, href: `${show.href}/awards` } : undefined);
// The GIF picker's header, in every comment box on the page.
gifArtContext.set(() => show.fanart);
const ratingTarget = $derived({ type: 'show' as const, id: show.id, title: show.fullTitle });
const allEpisodes = $derived(`${show.href}/seasons/all`);
const media = $derived({
  type: 'show' as const,
  id: show.id,
  slug: show.slug,
  title: show.title,
  airedEpisodes: show.airedEpisodes,
  totalRuntime: show.totalRuntime,
});
const lazy = () => browserSectionsClient(data.user !== null);
const guestStars = $derived(
  show.guestStars.cast
    ? { cast: show.guestStars.cast }
    : {
        count: show.guestStars.count,
        load: () => fetchGuestStars({ show: show.id, actorSpoilers: show.actorSpoilers }),
      },
);

const sections = $derived([
  { label: 'Overview', href: '#overview' },
  { label: 'Stats', href: `${show.href}/stats`, page: true },
  { label: 'Parental Guide', href: `${show.href}/parental-guide`, page: true },
  ...(awards ? [{ label: 'Awards', href: awards.href, page: true }] : []),
  { label: 'Activity', href: '#activity' },
  { label: 'Recent Episodes', href: '#recent-episodes' },
  ...(show.cast.length > 0 || show.guestStars.count > 0
    ? [{ label: 'People', href: '#people', more: { href: `${show.href}/people`, text: 'All people', drilldown: 'social' } }]
    : []),
  ...(show.seasonCount > 0
    ? [{
      label: countLabel(show.seasonCount, 'Season'),
      href: '#seasons',
      more: { href: allEpisodes, text: 'All episodes', drilldown: 'seasons' },
    }]
    : []),
  { label: 'Videos', href: '#videos', more: { href: `${show.href}/videos`, text: 'All videos', drilldown: 'videos' } },
  ...(data.sentiment
    ? [{
      label: 'Sentiment',
      href: '#sentiment',
      icon: verdictIcon(data.sentiment.verdict),
    }]
    : []),
  {
    label: countLabel(show.commentCount, 'Comment'),
    href: '#comments',
    more: { href: `${show.href}/comments`, text: 'All comments', drilldown: 'comments' },
  },
  {
    label: countLabel(show.listCount, 'List'),
    href: '#lists',
    more: { href: `${show.href}/lists`, text: 'All lists', drilldown: 'popular-lists' },
  },
]);
</script>

<SeoHead {...toShowSeo(show)} />

<!-- Hrefs are built from API slugs, and resolve() only takes literal routes. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

<FanartHeader image={show.fanart} dropped={overlay.state('show', show.id).dropped}>
  <SummaryTitle title={show.title} year={show.year} certification={show.certification} {awards} {parental} />
  {#snippet stats()}
    <RatingsStrip rating={show.rating} rateLabel="show" {ratingTarget} external={show.external} counts={show.counts}
      statsHref="{show.href}/stats" />
  {/snippet}
</FanartHeader>

<SummaryFrame label={show.title}>
  {#snippet tools()}
    <MediaTools target={{ type: 'show', id: show.id, title: show.title, year: show.year, fanart: show.fanart }} />
  {/snippet}

  {#snippet sidebar()}
    <SummaryPoster {ratingTarget} image={show.poster} alt={show.fullTitle} lastSeen={progress?.lastSeen} />
    <WatchNow button={data.watchNow} title={show.title} year={show.year} fanart={show.fanart} />
    <SectionNav {sections} label="{show.title} sections" />
    <ExternalLinks links={show.links} share={{ href: show.href, title: show.fullTitle }} />
  {/snippet}

  {#snippet details()}
    <ShowDetails {show} privateNotes={data.privateNotes} />
  {/snippet}

  {#snippet actions()}
    <WatchNow button={data.watchNow} title={show.title} year={show.year} fanart={show.fanart} phone />
    <ActionButtons checkin={progress?.checkin} show={show.id} listTarget={ratingTarget} favorites favoriteTarget={{ ...ratingTarget, title: show.title, year: show.year, fanart: show.fanart }} historyTarget={{ ...ratingTarget, airedEpisodes: show.airedEpisodes, runtime: show.runtime, episodeIds: show.episodeIds }} />
  {/snippet}

  <!-- Keyed on the item: moving to another movie or show keeps this page, so the lazy sections start over. -->
  {#key media.slug}
    <LazySection id="activity" load={() => lazy().activity(media)}>
      <!-- Signed out, it shows only when someone's watching, so it seldom comes. -->
      {#snippet pending()}{#if data.user}<SummarySectionShimmer section="activity" />{/if}{/snippet}
      {#snippet children(tabs)}<ActivityTabs {tabs} />{/snippet}
    </LazySection>
  {/key}
  <RecentEpisodes
    upNext={recent.upNext}
    pending={progress === undefined}
    next={recent.next}
    aired={recent.aired}
    allHref={allEpisodes}
    datePreferences={data.datePreferences}
  />
  <ActorsStrip
    groups={[
      { id: 'season-regulars', label: 'Series Regulars', cast: show.cast, portraitOf: show.portraitOf },
      { id: 'guest-stars', label: 'Guest Stars', portraitOf: show.portraitOf, ...guestStars },
    ]}
    crew={show.crew}
    creditsHref="{show.href}/people"
  />
  <SeasonsGrid showId={show.id} seasons={show.seasons} signedIn={data.signedIn} initialFilters={data.filters} datePreferences={data.datePreferences} />
  {#key media.slug}
    <LazySection id="videos" load={() => lazy().videos(media)}>
      {#snippet pending()}<SummarySectionShimmer section="videos" />{/snippet}
      {#snippet children(videos)}<VideosRail {videos} href={show.href} />{/snippet}
    </LazySection>
  {/key}
  {#if data.sentiment}
    <SentimentSection sentiment={data.sentiment} />
  {/if}
  {#key media.slug}
    {#snippet newCommentForm()}<NewCommentForm item={{ type: 'show', id: show.id, title: show.title, airedEpisodes: show.airedEpisodes }} />{/snippet}
    <LazySection id="comments" load={() => lazy().comments(media)} eager={newComment.visible}>
      {#snippet pending()}<SummarySectionShimmer section="comments" />{/snippet}
      {#snippet children(tabs)}
        <CommentsPreview form={newCommentForm} reload={(language) => lazy().comments(media, language)}
          {tabs}
          item={{ type: 'show', id: show.id, title: show.title, airedEpisodes: show.airedEpisodes }}
          viewer={data.user ? { slug: data.user.slug } : null}
          count={show.commentCount}
          href={show.href}
          dateOptions={data.datePreferences}
        />
      {/snippet}
    </LazySection>
  {/key}
  {#key media.slug}
    <LazySection id="lists" load={() => lazy().lists(media)}>
      {#snippet pending()}<SummarySectionShimmer section="lists" />{/snippet}
      {#snippet children(lists)}<ListsPreview tabs={lists} count={show.listCount} href={show.href} />{/snippet}
    </LazySection>
  {/key}
</SummaryFrame>

{#key media.slug}
  <RelatedItems title={show.title} source={data.relatedSource} load={() => lazy().related(media, data.relatedSource.genre)}
  loadPeople={(card) => lazy().relatedPeople(card)} datePreferences={data.datePreferences} />
{/key}

<PageExtras type="show" id={show.id} viewer={data.user?.slug} />
