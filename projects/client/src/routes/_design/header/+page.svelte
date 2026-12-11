<script lang="ts">
import avatar from '#lib/assets/trakt-logo-red.png';
import mandalorian from '#lib/assets/welcome-mandalorian.jpg';
import breakingBad from '#lib/assets/breaking-bad-fanart.jpg';
import brooklyn from '#lib/assets/dashboard-welcome.jpg';
import profileCover from '#lib/assets/profile-cover-default.jpg';
import { headerArt } from '#lib/components/header/headerArt.ts';
import Footer from '#lib/components/footer/Footer.svelte';
import Header from '#lib/components/header/Header.svelte';
import PromotionTag from '#lib/promotions/PromotionTag.svelte';
import Signpost from '#lib/components/signpost/Signpost.svelte';
import WatchingNowBar from '#lib/components/users/WatchingNowBar.svelte';
import DemoChoice from '#lib/design/DemoChoice.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import type { WatchingNow } from '#lib/users/WatchingNow.ts';
import type { HeaderUser } from '#lib/components/header/HeaderUser.ts';
import type { DarkKnight } from '#lib/settings/DarkKnight.ts';
import type { OneClick } from '#lib/settings/OneClick.ts';
import { oneClickPrefs } from '#lib/settings/oneClickPrefs.ts';
import type { SettingsBody } from '#lib/settings/SettingsBody.ts';
import { PLACEHOLDER_AVATAR } from '#lib/users/placeholderAvatar.ts';
import { dayIn } from '#lib/utils/dayIn.ts';
import { demoPromotion } from './demoPromotion.ts';
import { libraryStages, toDemoLibrary } from '../first-night/library.ts';
import { seedOverlay } from '../first-night/seedOverlay.svelte.ts';

const { data } = $props();

const demoUser = { slug: 'og_red', firstName: 'OG', displayName: 'OG Red', avatarUrl: avatar, joinedAt: '2020-08-20T19:23:00Z', named: true };
// Joined twelve days ago, so the Getting started pill shows.
const joinedAt = `${dayIn(new Date(Date.now() - 12 * 86_400_000).toISOString(), 'UTC')}T20:41:00Z`;
const NEW_MEMBER = 'New member';
const users: Record<string, HeaderUser | null> = {
  'Signed out': null,
  'Renewing an expired token': null,
  'Signed in': { ...demoUser, isVip: false, isDirector: false },
  'Signed in, VIP': { ...demoUser, isVip: true, isDirector: false },
  'Director, with Live to pick': { ...demoUser, isVip: true, isDirector: true },
  [NEW_MEMBER]: {
    slug: 'reel_rookie',
    firstName: 'reel_rookie',
    displayName: 'reel_rookie',
    avatarUrl: PLACEHOLDER_AVATAR,
    joinedAt,
    named: false,
    isVip: false,
    isDirector: false,
  },
};

// The art a page hands the header, which tints the bar's glass with it.
const BACKDROPS: Record<string, string | undefined> = {
  None: undefined,
  'Dark art': mandalorian,
  'Bright art': brooklyn,
  'Gray and yellow art': breakingBad,
  'Red profile cover': profileCover,
};

// A member's own bar, as the og-header cookie keeps it. Many folds the links that don't fit into More.
const LINKS: Record<string, readonly string[] | null> = {
  Default: null,
  Customized: ['dashboard', 'progress', 'watchlist', 'shows', 'movies', 'movies-boxoffice', 'calendar'],
  Many: [
    'dashboard',
    'discover',
    'shows',
    'movies',
    'calendar',
    'progress',
    'watchlist',
    'history',
    'lists',
    'movies-boxoffice',
  ],
};

const endsIn = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const scrobbling: WatchingNow = {
  action: 'scrobble',
  item: { type: 'episode', id: 62_161 },
  showId: 1388,
  title: 'Breaking Bad',
  episode: { number: '5x14', title: 'Ozymandias' },
  href: '/shows/breaking-bad/seasons/5/episodes/14',
  fanartUrl: breakingBad,
  stillUrl: breakingBad,
  endsAt: endsIn(31),
  runtime: 48,
};
const WATCHING: Record<string, WatchingNow | null> = {
  Nothing: null,
  Scrobbling: scrobbling,
  'Checked in': { ...scrobbling, action: 'checkin', stillUrl: null },
  'Just finished': { ...scrobbling, endsAt: endsIn(-1) },
};

let offer = $state('None');
let who = $state('Signed out');
let playing = $state('Scrobbling');
let bar = $state('Default');
let backdrop = $state('Dark art');
const art = $derived(BACKDROPS[backdrop]);
let darkKnight = $state<DarkKnight>('false');
let oneClick = $state<OneClick>(oneClickPrefs.DEFAULTS);
const user = $derived(users[who] ?? null);
const threeSeen = libraryStages.find(({ id }) => id === 'three') ?? libraryStages[0];
seedOverlay(() => (who === NEW_MEMBER ? toDemoLibrary(threeSeen, []) : null));
const renewing = $derived(who === 'Renewing an expired token');
const promotion = $derived(offer === 'Running' && !user?.isVip ? demoPromotion : null);

// The profile menu's "Dark Knight" item saves here instead of the API; each card's Light and Dark preview the themes.
function save(body: SettingsBody) {
  const next = body.browsing?.dark_knight;
  if (next === 'false' || next === 'true' || next === 'auto') darkKnight = next;
  return Promise.resolve({ saved: true, errors: [] });
}

// Its one-click choices stay on this page instead of the browser's cookie.
function keepOneClick(prefs: OneClick) {
  oneClick = prefs;
  return Promise.resolve();
}
</script>

<Specimen title="Top bar" bleed
  note="Pick a viewer and the art behind the bar, which tints its glass. Click the magnifier or press / to search (shimmering rows hold the starting list's place while it loads; pick Lists for the popular personal and official lists side by side, with ← → between them), and hover the signpost or the profile button for their menus. In the profile menu, Settings swaps the rows for Dark Knight's Auto, Off and On switch and selects for what one click on the watched and list buttons does; the menu then stays open when the mouse leaves, until Esc or a click outside. Signed in and watching, a dot sits left of the signpost: hover it for the watching card. Signed in, put the mouse anywhere on the bar and the pencil after the links fades in; click it to edit: drag a link's grip or use its arrow keys, trash links, and add pages, charts and calendars from Add Link's popup. Set Offer to Running, signed out or without VIP, for the Get VIP pill turned into the offer. Narrow the window with Many to see links fold into More.">
  <div class="knobs">
    <DemoChoice label="Viewer" options={Object.keys(users).map((value) => ({ value, label: value }))} bind:value={who} />
    <DemoChoice label="Backdrop" options={Object.keys(BACKDROPS).map((value) => ({ value, label: value }))}
      bind:value={backdrop} />
    <DemoChoice label="Offer" options={['None', 'Running'].map((value) => ({ value, label: value }))} bind:value={offer} />
    <DemoChoice label="Links" options={Object.keys(LINKS).map((value) => ({ value, label: value }))} bind:value={bar} />
    <DemoChoice label="Watching" options={Object.keys(WATCHING).map((value) => ({ value, label: value }))}
      bind:value={playing} />
  </div>
  <div class="site">
    <Header {user} {renewing} searchType={data.searchType} {darkKnight} {save} {oneClick} {keepOneClick} links={LINKS[bar] ?? null}
      watching={WATCHING[playing] ?? null} {promotion} />
    {#if art}
      <div class="backdrop" style:background-image="url('{art}')" {@attach headerArt(art)}></div>
    {:else}
      <div class="backdrop plain"></div>
    {/if}
  </div>
</Specimen>

<Specimen title="Watching card" bleed
  note="The header dot's hover card: the profile's watching-now player at the header card's width, so it takes the bar's narrow layout. Only your own check-in has Cancel.">
  <div class="cards">
    {#each Object.entries(WATCHING) as [label, item] (label)}
      {#if item}
        <Variant {label}>
          <div class="stage" style:background-image="url('{breakingBad}')">
            <WatchingNowBar watching={item} owner="self" card />
          </div>
        </Variant>
      {/if}
    {/each}
  </div>
</Specimen>

<Specimen title="Promotion tag"
  note="The tag that leads the Get VIP pill during an offer: the promotion's name in mono caps, a word to a line, white on black.">
  <p class="marks"><PromotionTag label={demoPromotion.name} /></p>
</Specimen>

<Specimen title="Signpost"
  note="og's help mark, 1em square in the text's color: the help menu's trigger and the help page's title.">
  <p class="marks"><Signpost /> <Signpost /> <Signpost /></p>
</Specimen>

<Specimen title="Footer" bleed note="The same on every page, under the content.">
  <Footer />
</Specimen>

<style>
.knobs {
  display: grid;
  gap: var(--space-base-inline);
  padding: var(--design-canvas-padding);
}

.cards {
  display: flex;
  flex-wrap: wrap;
  gap: var(--gutter);
  padding: var(--design-canvas-padding);
}

/* Over art, like the page under the header. */
.stage {
  padding: var(--design-canvas-padding);
  background-position: center;
  background-size: cover;
}

/* The mark at the help menu's size, then the help page title's, then twice that. */
.marks {
  display: flex;
  align-items: center;
  gap: var(--gutter);
  margin: 0;

  & :global(.signpost:nth-child(1)) {
    font-size: var(--header-signpost);
  }

  & :global(.signpost:nth-child(2)) {
    font-size: var(--font-size-base);
  }

  & :global(.signpost:nth-child(3)) {
    font-size: calc(var(--header-signpost) * 2);
  }
}

/* The bar is fixed to this frame instead of the window, so it sits over the art as it does on a page. */
.site {
  contain: layout;
}

/* Stands in for a page's fanart header, running under the bar. */
.backdrop {
  block-size: var(--fanart-header-height);
  background: center 25% / cover no-repeat;

  &.plain {
    background: var(--color-surface);
  }
}
</style>
