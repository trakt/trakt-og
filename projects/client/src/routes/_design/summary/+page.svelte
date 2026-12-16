<!-- A movie summary's top with real art, then its lazy sections with made-up data: activity, comments, lists, related. -->
<script lang="ts">
import { page } from '$app/state';
import FanartHeader from '#lib/components/media/FanartHeader.svelte';
import ActionButtons from '#lib/components/summary/ActionButtons.svelte';
import SummaryWatching from '#lib/components/summary/SummaryWatching.svelte';
import type { WatchingNow } from '#lib/users/WatchingNow.ts';
import ExternalLinks from '#lib/components/summary/ExternalLinks.svelte';
import MediaTools from '#lib/components/summary/MediaTools.svelte';
import Overview from '#lib/components/summary/Overview.svelte';
import RatingsStrip from '#lib/components/summary/RatingsStrip.svelte';
import SubpageTitle from '#lib/components/summary/SubpageTitle.svelte';
import SummaryFrame from '#lib/components/summary/SummaryFrame.svelte';
import SummaryPoster from '#lib/components/summary/SummaryPoster.svelte';
import HeadshotFlip from '#lib/components/summary/HeadshotFlip.svelte';
import { personPlaceholder } from '#lib/components/summary/personPlaceholder.ts';
import { mediaImage } from '#lib/images/mediaImage.ts';
import SummaryTitle from '#lib/components/summary/SummaryTitle.svelte';
import ActivityTabs from '#lib/components/summary/ActivityTabs.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import SummarySectionShimmer from '#lib/components/loading/SummarySectionShimmer.svelte';
import ActorsStrip from '#lib/components/summary/ActorsStrip.svelte';
import CastCard from '#lib/components/summary/CastCard.svelte';
import ViewToggle from '#lib/components/toolbar/ViewToggle.svelte';
import CountryFlag from '#lib/components/table/CountryFlag.svelte';
import CommentsPreview from '#lib/components/summary/CommentsPreview.svelte';
import SentimentSection from '#lib/components/summary/SentimentSection.svelte';
import SectionNav from '#lib/components/summary/SectionNav.svelte';
import { verdictIcon } from '#lib/sentiment/verdictIcon.ts';
import DemoChoice from '#lib/design/DemoChoice.svelte';
import type { Sentiment } from '#lib/sentiment/Sentiment.ts';
import AddCommentLink from '#lib/components/comments/AddCommentLink.svelte';
import NewCommentForm from '#lib/components/comments/NewCommentForm.svelte';
import { newComment } from '#lib/components/comments/newComment.svelte.ts';
import ListsPreview from '#lib/components/summary/ListsPreview.svelte';
import RelatedItems from '#lib/components/summary/RelatedItems.svelte';
import VideosRail from '#lib/components/summary/VideosRail.svelte';
import type { CommentTab } from '#lib/summary/sectionsClient.ts';
import type { SummaryList } from '#lib/summary/toSummaryList.ts';
import type { ListTab } from '#lib/summary/toListTabs.ts';
import { type ActivityTab, toActivity } from '#lib/summary/toActivity.ts';
import { socialFeedFixture } from '#lib/dashboard/socialFeedFixture.ts';
import type { RelatedCard } from '#lib/summary/toRelatedCard.ts';
import type { VideoCard } from '#lib/videos/toVideoCards.ts';
import { countLabel } from '#lib/utils/countLabel.ts';
import { formatting, movie, review, spoiler } from '../comments/fixtures.ts';
import { breakingBad, noWayHome, pilot, whalefallSentiment } from './fixtures.ts';

// Shows the Add comment buttons, as for a signed-in viewer; they open the comments preview's form.
$effect(() => newComment.mount());
let view = $state<'grid' | 'list'>('grid');
const demoHeadshot = mediaImage({ type: 'person', id: 17419, slot: 'headshot', size: 'medium' });
const demoPortrait = mediaImage({ type: 'movie', id: noWayHome.id, slot: 'poster', size: 'medium' });
// Made-up people with no headshots, so each Futurama silhouette shows: Leela, Fry, then Zoidberg.
const person = (name: string, characters: string, gender?: string, episodes = 0) => ({
  name,
  slug: name.toLowerCase().replace(/ /g, '-'),
  id: 0,
  characters,
  gender,
  episodes,
});
const regulars = [
  person('Avery Stone', 'Captain Mara Vell', 'female', 24),
  person('Jonah Pike', 'Dr. Felix Brandt Jr.', 'male', 24),
  person('Sam Okafor', 'The Archivist', 'non_binary', 18),
  person('Riley Quinn', 'Officer Dale Hart', undefined, 9),
  person(
    'Maximilian Ashworth-Delacroix',
    'Commander Elias Thorne / Young Elias Thorne / The Voice of the Archive / Narrator / Himself / Thorne (Future)',
    'male',
    22,
  ),
];
const guestStars = [person('Ines Varga', 'Nurse Kepler', 'female', 3), person('Omar Reyes', 'Dock Worker', 'male', 1)];
// Guest Stars waits two seconds the first time it's picked, then shows; Failed Guests never loads, for Try again.
const loadGuestStars = () => new Promise<typeof guestStars>((resolve) => setTimeout(() => resolve(guestStars), 2000));
const crew = [
  { id: 'directing', label: 'Directing', cast: [person('Noor Haddad', 'Director', 'female', 6)] },
  { id: 'writing', label: 'Writing', cast: [person('Theo Marsh', 'Writer, Story', 'male', 12)] },
];
const ratingTarget = { type: 'movie', id: noWayHome.id, title: noWayHome.fullTitle } as const;

const endsIn = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const watchingMovie: WatchingNow = {
  action: 'scrobble',
  item: { type: 'movie', id: noWayHome.id },
  showId: null,
  title: noWayHome.title,
  episode: null,
  href: noWayHome.href,
  fanartUrl: null,
  stillUrl: null,
  endsAt: endsIn(33),
  runtime: noWayHome.runtime,
};
const watchingEpisode: WatchingNow = {
  action: 'checkin',
  item: { type: 'episode', id: pilot.id },
  showId: breakingBad.id,
  title: breakingBad.title,
  episode: { number: pilot.number, title: pilot.title },
  href: pilot.href,
  fanartUrl: null,
  stillUrl: null,
  endsAt: endsIn(21),
  runtime: pilot.runtime,
};
const watchingStates = [
  { label: "Scrobbling, on the movie's page", watching: watchingMovie, episodeLine: false },
  { label: "Checked in, on the show's page", watching: watchingEpisode, episodeLine: true },
  { label: 'Just finished', watching: { ...watchingMovie, endsAt: endsIn(-1) }, episodeLine: false },
];
const biography =
  'Avery Stone is an actor known for [*Spider-Man: No Way Home*](https://app.trakt.tv/movies/spider-man-no-way-home-2021) and [*Breaking Bad*](https://app.trakt.tv/shows/breaking-bad). An early role was a guest spot on [M*A*S*H](https://app.trakt.tv/shows/m-a-s-h).';

const AVATAR = 'https://media.trakt.tv/hotlink-ok/placeholders/medium/zoidberg.png';
const watcher = (i: number) => ({
  username: `member_${i}`,
  private: i === 7,
  deleted: false,
  ids: { trakt: i, slug: `member_${i}` },
  images: { avatar: { full: AVATAR } },
});
// One of the followed members watching now, in the dashboard's live card.
const live = socialFeedFixture.live(new Date()).slice(2, 3).map((watch) => ({
  ...watch,
  member: { ...watch.member, key: 'member_2', name: 'member_2', slug: 'member_2', href: '/users/member_2' },
}));
// Thirty watching now, three of them followed; sixteen followed members with plays, a few with ratings.
const activity: readonly ActivityTab[] = toActivity({
  watching: Array.from({ length: 30 }, (_, i) => watcher(i)),
  following: new Set(['member_2', 'member_5', 'member_11']),
  live,
  item: { type: ratingTarget.type, id: ratingTarget.id },
  social: Array.from({ length: 16 }, (_, i) => ({
    user: watcher(i + 40),
    watched: {
      plays: Math.max(1, Math.round(60 / (1 + i * 0.6))),
      rating: i % 2 === 0 ? { rating: [10, 10, 9, 9, 10, 8, 7, 9][i / 2] ?? 9 } : null,
    },
  })),
});

const comments: readonly CommentTab[] = [
  { id: 'likes', label: 'Popular', comments: [review, formatting] },
  { id: 'recent', label: 'Recent', comments: [spoiler] },
];

const list = (id: number, name: string, extra: Partial<SummaryList> = {}) => ({
  id,
  kind: 'personal' as const,
  href: `/users/og_tester/lists/${id}`,
  name,
  owner: {
    slug: 'og_tester',
    name: 'OG Tester',
    href: '/users/og_tester',
    avatar: AVATAR,
    vip: { kind: 'vip' as const, tag: null, years: null },
  },
  posters: [{}, {}, {}, {}, {}],
  itemCount: 24,
  likeCount: 12,
  commentCount: 2,
  pills: [],
  description: 'Crews, vaults and one last job.',
  ...extra,
});
const official = (id: number, name: string, slug: string, itemCount: number) =>
  list(id, name, { kind: 'official', href: `/lists/official/${slug}`, pills: ['Official List'], itemCount, commentCount: undefined });
const personalLists = { id: 'personal', label: 'Personal', lists: [list(2, 'Heist Night'), list(3, 'Michael Mann, ranked')] } as const;
const listTabs: readonly ListTab[] = [
  {
    id: 'official',
    label: 'Official',
    total: 11,
    lists: [
      official(1, 'Heat Collection', 'heat-collection', 2),
      official(4, 'IMDB: Top Rated Movies', 'imdb-top-rated-movies', 250),
      official(5, 'Trakt: Popular Movies', 'trakt-popular-movies', 250),
    ],
  },
  personalLists,
  { id: 'me', label: 'Mine', total: 1, lists: [list(6, 'Rewatch pile', { owner: { ...list(6, '').owner, slug: 'og_tester' } })] },
];

// Eighteen picks, so more opens a second row and a third. Heat's crime subgenres spread over them, and two share its
// people: one all thirteen, past the ten its tooltip names.
const relatedSubgenres = ['heist', 'organized-crime', 'neo-noir', 'police-detective', 'los-angeles'];
const heatPeople = [
  'Al Pacino',
  'Robert De Niro',
  'Val Kilmer',
  'Jon Voight',
  'Tom Sizemore',
  'Diane Venora',
  'Amy Brenneman',
  'Ashley Judd',
  'Mykelti Williamson',
  'Wes Studi',
  'Ted Levine',
  'Danny Trejo',
  'Michael Mann',
].map((name, i) => ({ id: i + 1, name }));
const related: readonly RelatedCard[] = Array.from({ length: 18 }, (_, i) => ({
  type: 'movie',
  id: 900 + i,
  href: '/movies/heat-1995',
  title: `Related Movie ${i + 1}`,
  year: 1990 + i,
  released: true,
  rating: 8 - i / 6,
  subgenres: relatedSubgenres.filter((_, j) => (i + j) % 3 !== 0),
}));
const relatedSource = { subgenres: relatedSubgenres, people: heatPeople.map(({ id }) => id) };
const relatedPeople = (card: RelatedCard) =>
  Promise.resolve(
    card.id === 901
      ? heatPeople
      : card.id === 904
      ? heatPeople.filter(({ name }) => name === 'Michael Mann')
      : [],
  );

// Two real YouTube ids, so the thumbnails load; a start time keeps each card's link its own.
const video = (type: VideoCard['type'], title: string, id: string, start: number): VideoCard => ({
  type,
  title,
  href: `https://youtube.com/watch?v=${id}&t=${start}`,
  image: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
});
const videos: readonly VideoCard[] = [
  video('trailer', 'Official Trailer', 'HhesaQXLuRY', 0),
  video('teaser', 'Teaser', 'dfeUzm6KF4g', 0),
  video('featurette', 'Inside the Episode', 'HhesaQXLuRY', 10),
  video('clip', 'Opening Scene', 'dfeUzm6KF4g', 10),
  video('behind the scenes', 'Making the Show', 'HhesaQXLuRY', 20),
];

const sentimentViewers = [
  { value: 'vip', label: 'VIP' },
  { value: 'free', label: 'Free' },
] as const;
const verdicts = [
  { value: 'positive', label: 'Positive' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'negative', label: 'Negative' },
] as const;
let sentimentViewer = $state<'vip' | 'free'>('vip');
let sentimentVerdict = $state<Sentiment['verdict']>('mixed');
const sentimentSections = $derived([
  { label: 'Overview', href: '#overview' },
  { label: 'Sentiment', href: '#sentiment', icon: verdictIcon(sentimentVerdict) },
  { label: 'Comments', href: '#comments' },
]);
const sentiment = $derived({
  ...whalefallSentiment,
  verdict: sentimentVerdict,
  ...(sentimentViewer === 'free' ? { analysis: null, highlight: null } : {}),
});
</script>

{#snippet newCommentForm()}<NewCommentForm item={movie} />{/snippet}

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<Specimen title="Summary top" bleed
  note="A movie's page as it opens: the title tags and ratings strip on the art, the poster rising into it, the section links (Sentiment ends in its verdict's icon, following the Sentiment demo's Verdict pick, and glides there), the links out ending in the share tile, the overview and the action stack. In a window shorter than the sidebar, it scrolls with the page until its last tool shows, then stays put. Each action works for a signed-in viewer, and a signed-in viewer's shared link carries their share code.">
  <FanartHeader image={noWayHome.fanart}>
    <SummaryTitle title={noWayHome.title} year={noWayHome.year} certification={noWayHome.certification}
      links={[noWayHome.collection]} credits={noWayHome.credits}
      awards={{ count: null, text: 'Oscar nominee', won: false, wins: 0, nominations: 1, href: `${noWayHome.href}/awards` }} />
    {#snippet stats()}
      <RatingsStrip rating={{ value: noWayHome.rating, votes: noWayHome.votes, href: `${noWayHome.href}/stats` }}
        rateLabel="movie" {ratingTarget} external={noWayHome.external}
        counts={[{ count: noWayHome.favorited, label: 'favorited' }]} statsHref="{noWayHome.href}/stats" />
    {/snippet}
  </FanartHeader>
  <SummaryFrame label={noWayHome.title}>
    {#snippet tools()}
      <MediaTools target={{ type: 'movie', id: noWayHome.id, title: noWayHome.title, year: noWayHome.year, fanart: noWayHome.fanart }} />
    {/snippet}
    {#snippet sidebar()}
      <SummaryPoster {ratingTarget} image={noWayHome.poster} alt={noWayHome.fullTitle} />
      <SectionNav sections={sentimentSections} label="{noWayHome.title} sections" />
      <ExternalLinks links={[{ label: 'IMDB', href: 'https://www.imdb.com/title/tt10872600' }, { label: 'TMDB', href: noWayHome.tmdb }]}
        share={{ href: noWayHome.href, title: noWayHome.fullTitle }} />
    {/snippet}
    {#snippet details()}
      <Overview tagline={noWayHome.tagline} overview={noWayHome.overview} />
    {/snippet}
    {#snippet actions()}
      <ActionButtons listTarget={ratingTarget} checkin={{ type: 'movie', id: noWayHome.id }} favorites
        favoriteTarget={{ ...ratingTarget, title: noWayHome.title, year: noWayHome.year, fanart: noWayHome.fanart }}
        historyTarget={{ ...ratingTarget, runtime: noWayHome.runtime, released: true }} />
    {/snippet}
  </SummaryFrame>
</Specimen>

<Specimen title="Biography"
  note="A person's biography links the movies and shows the API marked in it to their summary pages, in the site's red link color. Classic OG showed plain text here.">
  <Overview overview={biography} />
</Specimen>

<Specimen title="Show check in"
  note="A show's Check In goes to the viewer's next episode to watch, once it has aired. It comes from the progress the page already loads.">
  <div class="poster-demo">
    <ActionButtons checkin={{ type: 'episode', id: pilot.id }} history={false} library={false}
      list={false} comment={false} />
  </div>
</Specimen>

<Specimen title="Person credit progress"
  note="A person's page, signed in: how many of the credits the filters leave are watched and in the library, read-only, each with the show summary's bar under it, filled to its percent. Nothing done, the button stays outlined with no bar.">
  <div class="watching-demo">
    <ActionButtons progress={{ watched: 12, collected: 5, total: 45 }} history={false} library={false}
      list={false} comment={false} />
  </div>
</Specimen>

<Specimen title="Watching now"
  note="Check In while you're watching this page's movie or episode, or any episode of this page's show: Check In's red with the live dot in white, the time watched and left ticking under Watching Now, and a white line along the bottom edge. A check-in splits off a ✕ tile like history's +; a scrobble has none. A show's page gives the episode's number and links to it. Once it ends the dot stops, then Check In comes back.">
  <div class="watching-demo">
    {#each watchingStates as { label, watching, episodeLine } (label)}
      <Variant {label}>
        <SummaryWatching {watching} {episodeLine} />
      </Variant>
    {/each}
  </div>
</Specimen>

<Specimen title="Subpage title" bleed
  note="An episode's Stats page: the page label leads the tag bar, a slash splits the show from its season, then the episode type.">
  <FanartHeader image={pilot.screenshot} slim>
    <SubpageTitle label="Stats" target={{ type: 'episode', id: pilot.id, season: pilot.season }} parents={pilot.parents}
      type={pilot.episodeType} certification={breakingBad.certification} number={pilot.number} title={pilot.title}
      href={pilot.href} />
  </FanartHeader>
</Specimen>

<Specimen title="List poster" note="A list's summary poster: its first four posters, quartered.">
  <div class="poster-demo">
    <SummaryPoster alt="Heist Night"
      posters={[{ image: noWayHome.posterThumb }, { image: breakingBad.posterThumb }, {}, {}]} />
  </div>
</Specimen>

<Specimen title="Person poster"
  note="A person's page, reached from a cast list that showed them in character, opens on that portrait. Their headshot peeks out from behind the top-left corner; click it (or tab to it) and the two cards shuffle, the headshot to the front and the portrait behind. A movie poster stands in for the portrait here, since real portraits need the week's token. Without a portrait that loads, nothing peeks out.">
  <div class="flip-demo">
    <Variant label="From a cast list">
      <div class="poster-demo">
        <HeadshotFlip headshot={demoHeadshot} portraits={[demoPortrait]}
          placeholder={personPlaceholder('male')} alt="A person" />
      </div>
    </Variant>
    <Variant label="No portrait">
      <div class="poster-demo">
        <HeadshotFlip headshot={demoHeadshot} placeholder={personPlaceholder('male')} alt="A person" />
      </div>
    </Variant>
  </div>
</Specimen>

<Specimen title="People"
  note="One dropdown of the actor and crew groups, eight cards across that scroll sideways, and All People linking to the picked group. Guest Stars loads when picked, with shimmers meanwhile; Failed Guests shows its Try again. People without a headshot get a silhouette by gender, which also shows while a headshot loads. Local OG: /shows/breaking-bad.">
  <ActorsStrip groups={[
    { id: 'season-regulars', label: 'Series Regulars', cast: regulars },
    { id: 'guest-stars', label: 'Guest Stars', count: guestStars.length, load: loadGuestStars },
    { id: 'failed-guests', label: 'Failed Guests', count: 12, load: async () => null },
  ]} {crew} creditsHref="/shows/demo/people" />
  <p>The people page's cards: <ViewToggle bind:view /> flips them between the grid card and the list row. Hover the last card: a name or role cut off shows in full in a tooltip, and the list row gives roles three lines first.</p>
  <ul class={['people-demo', view]}>
    {#each regulars as member (member.slug)}
      <li>
        <CastCard name={member.name} href="/people/{member.slug}" gender={member.gender} role={member.characters}
          episodes={countLabel(member.episodes, 'episode')} layout={view === 'list' ? 'row' : 'card'} />
      </li>
    {/each}
  </ul>
</Specimen>

<Specimen title="Activity"
  note="Watching now and People You Follow, with one followed member watching live. Signed in, shimmering cells hold its place while it loads.">
  <Variant label="Loaded"><ActivityTabs tabs={activity} /></Variant>
  <Variant label="Loading"><SummarySectionShimmer section="activity" /></Variant>
</Specimen>

<Specimen title="Videos"
  note="It opens on the trailers, else the teasers, else All, where each card tags its type in the type's color. A plain click plays a video in the popup. OG had none; v3's Extras row is the model.">
  <Variant label="Loaded"><VideosRail {videos} href="/shows/demo" /></Variant>
  <Variant label="Loading"><SummarySectionShimmer section="videos" /></Variant>
</Specimen>

<Specimen title="Sentiment section"
  note="What popular comments say, above Comments on a movie's or show's summary for signed-in viewers. A VIP also gets the analysis and highlight, people linked. The sidebar's Sentiment link carries the verdict as a tag and glides here.">
  <DemoChoice label="Viewer" options={sentimentViewers} bind:value={sentimentViewer} />
  <DemoChoice label="Verdict" options={verdicts} bind:value={sentimentVerdict} />
  <SentimentSection {sentiment} />
</Specimen>

<Specimen title="Comments and lists previews"
  note="What loads at the bottom of /movies/fight-club-1999 as it scrolls into view, with shimmering comments and list rows in their places until it does. Lists opens on Official, the collection first; Type switches to Personal or Mine (your own lists with the title, signed in), and All N Lists follows the pick. With only one kind there is no dropdown.">
  <Variant label="Loaded">
    <CommentsPreview
      form={newCommentForm}
      reload={() => Promise.resolve(comments)}
      tabs={comments}
      item={movie}
      viewer={page.data.user ? { slug: page.data.user.slug } : null}
      count={128}
      href="/movies/heat-1995"
      dateOptions={page.data.datePreferences}
    />
    <p>The comments subnav's Add comment: <AddCommentLink /></p>
    <ListsPreview tabs={listTabs} count={342} href="/movies/heat-1995" />
  </Variant>
  <Variant label="Personal lists only">
    <ListsPreview tabs={[personalLists]} count={2} href="/movies/heat-1995" />
  </Variant>
  <Variant label="Loading">
    <SummarySectionShimmer section="comments" />
    <SummarySectionShimmer section="lists" />
  </Variant>
</Specimen>

<Specimen title="Country flags"
  note="The flag before a country's name on release dates. Aruba has no flag file: alone it draws nothing, and with holdSpace it keeps an empty slot so names in a column line up.">
  <Variant label="In a column">
    <ul class="flag-demo">
      {#each [{ code: 'us', name: 'United States' }, { code: 'aw', name: 'Aruba' }, { code: 'gb', name: 'United Kingdom' }] as { code, name } (code)}
        <li><CountryFlag {code} holdSpace />{name}</li>
      {/each}
    </ul>
  </Variant>
  <Variant label="Alone">
    <ul class="flag-demo">
      <li><CountryFlag code="us" />United States</li>
      <li><CountryFlag code="aw" />Aruba</li>
    </ul>
  </Variant>
</Specimen>

<Specimen title="Related" bleed
  note="Eighteen picks, so More opens a second row and a third. Two share Heat's people. Hover a block under a poster for its topic; Related Movie 2's red block names ten people and counts the rest. A row of shimmering posters holds their place while they load.">
  <Variant label="Loaded">
    <RelatedItems title="Heat" source={relatedSource} load={() => Promise.resolve(related)} loadPeople={relatedPeople}
      datePreferences={page.data.datePreferences} />
  </Variant>
  <Variant label="Loading">
    <RelatedItems title="Heat" source={relatedSource} load={() => new Promise(() => {})} loadPeople={relatedPeople}
      datePreferences={page.data.datePreferences} />
  </Variant>
</Specimen>

<style>
.people-demo {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(var(--cast-grid-min), 1fr));
  gap: var(--cast-grid-row-gap) var(--actors-gap);
  margin-block: var(--gutter);
  padding: 0;
  list-style: none;

  &.list {
    grid-template-columns: repeat(var(--cast-list-columns), minmax(0, 1fr));
    gap: var(--cast-list-gap);
  }
}

.flag-demo {
  display: grid;
  gap: var(--space-release-rows);
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    display: flex;
    align-items: center;
    gap: var(--space-release-cell);
  }
}

/* The summary sidebar's width, which the action stack matches. */
/* The page's poster width, set on the row: a percentage width inside a flex item shrinks to the image. */
.flip-demo {
  display: grid;
  grid-template-columns: repeat(2, calc(var(--summary-offset) - var(--gutter)));
  gap: calc(2 * var(--gutter));
  padding-inline-start: var(--gutter);

  & .poster-demo {
    inline-size: auto;
  }
}
.poster-demo {
  inline-size: calc(var(--summary-offset) - var(--gutter));
}

/* Three across, each about as wide as a summary's action column; one alone keeps that width. */
.watching-demo {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--gutter);
}
</style>
