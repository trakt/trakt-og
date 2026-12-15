<script lang="ts">
  import { browser } from '$app/env';
  import LastThirtyDaysPanel from '#lib/components/dashboard/LastThirtyDaysPanel.svelte';
  import RecentlyWatchedPanel from '#lib/components/dashboard/RecentlyWatchedPanel.svelte';
  import RecommendationSpotlight from '#lib/components/dashboard/RecommendationSpotlight.svelte';
  import RecommendationsPanel from '#lib/components/dashboard/RecommendationsPanel.svelte';
  import SocialFeedPanel from '#lib/components/dashboard/SocialFeedPanel.svelte';
  import WatchingNowPanel from '#lib/components/dashboard/WatchingNowPanel.svelte';
  import HotInNetworkPanel from '#lib/components/dashboard/HotInNetworkPanel.svelte';
  import { SocialCircle } from '#lib/dashboard/socialCircle.svelte.ts';
  import SchedulePanel from '#lib/components/dashboard/SchedulePanel.svelte';
  import UpNextPanel from '#lib/components/dashboard/UpNextPanel.svelte';
  import WatchlistPanel from '#lib/components/dashboard/WatchlistPanel.svelte';
  import PinnedListPanel from '#lib/components/dashboard/PinnedListPanel.svelte';
  import type { PinnedList } from '#lib/dashboard/fetchPinnedList.ts';
  import type { ListSort } from '#lib/lists/resolveListSort.ts';
  import { toListStats } from '#lib/lists/toListStats.ts';
  import Specimen from '#lib/design/Specimen.svelte';
  import Variant from '#lib/design/Variant.svelte';
  import type { OnDeckItem } from '#lib/components/media/OnDeckItem.ts';
  import { dayIn } from '#lib/utils/dayIn.ts';
  import { toCalendarItems } from '#lib/calendars/toCalendarItems.ts';
  import type { DashboardRecommendations } from '#lib/dashboard/fetchRecommendations.ts';
  import { fetchUpNext } from '#lib/dashboard/fetchUpNext.ts';
  import type { DashboardWatchlist } from '#lib/dashboard/fetchWatchlist.ts';
  import type { LastThirtyDays } from '#lib/dashboard/LastThirtyDays.ts';
  import { lastThirtyDaysFixture } from '#lib/dashboard/lastThirtyDaysFixture.ts';
  import { recentlyWatchedFixture } from '#lib/dashboard/recentlyWatchedFixture.ts';
  import { recommendationsFixture } from '#lib/dashboard/recommendationsFixture.ts';
  import type { ScheduleDay } from '#lib/dashboard/ScheduleDay.ts';
  import { scheduleFixture } from '#lib/dashboard/scheduleFixture.ts';
  import { fetchSocialFeed, fetchSocialItems, type SocialFeed } from '#lib/dashboard/fetchSocialFeed.ts';
  import { type SocialSpan, socialWindows } from '#lib/dashboard/socialWindows.ts';
  import { socialFeedFixture } from '#lib/dashboard/socialFeedFixture.ts';
  import { toLastThirtyDays } from '#lib/dashboard/toLastThirtyDays.ts';
  import { type RecentPlay, toRecentPlay } from '#lib/dashboard/toRecentPlay.ts';
  import { toScheduleDays } from '#lib/dashboard/toScheduleDays.ts';
  import { upcomingDays } from '#lib/dashboard/upcomingDays.ts';
  import { watchlistFixture } from '#lib/dashboard/watchlistFixture.ts';
  import { toListItemCard } from '#lib/lists/toListItemCard.ts';
  import { dashboardPrefs } from '#lib/dashboard/dashboardPrefs.ts';
  import { scheduleStart } from '#lib/dashboard/scheduleStart.ts';
  import type { DashboardSettings } from '#lib/dashboard/DashboardSettings.ts';
  import { toDashboardSettings } from '#lib/dashboard/toDashboardSettings.ts';
  import { caughtUp, finished, upNextClient } from './fixtures.ts';

const { data } = $props();

// OG's defaults, which the page passes when the viewer never saved any.
const defaults = toDashboardSettings({ settings: null });

  // Eight cards fill two rows, so the pill has somewhere to go.
  const sample = fetchUpNext({ api: upNextClient, username: 'me', settings: defaults.upNext });
  // After a refresh, a card whose last aired episode was just watched: a show that ended, then one coming back.
  const caughtUpSample = sample.then(([first, ...rest]) => [
    ...first ? [finished(first, 'Ended')] : [],
    caughtUp,
  ...rest,
  ]);
  const empty = Promise.resolve([]);
  const loading = new Promise<readonly OnDeckItem[]>(() => {});
  // Built in the browser only, so the server never sees an unhandled rejection.
  const failed = browser ? Promise.reject(new Error('demo')) : loading;

  const DAY = 86_400_000;

  function scheduleDays(
    { shift = 0, busy = false, drop = false, only

    /** Days to move the fixture later by. */
    /** Just these shows. */
     }: { 
      shift?: number;
      busy?: boolean;
      drop?: boolean;
      only?: readonly string[]
     } = {}
  ): ScheduleDay[] {
    const { timeZone } = data.datePreferences;
    const today = dayIn(new Date().toISOString(), timeZone);
  const rows = scheduleFixture.rows(dayIn(new Date(Date.now() + shift * DAY).toISOString(), timeZone), { busy, drop })
    .filter(({ show }) => !only || only.includes(show?.title ?? ''));
    return toScheduleDays({
    days: upcomingDays({ items: toCalendarItems(rows), start: today, timeZone, count: 5 }),
      today,
      datePreferences: data.datePreferences,
      offers: scheduleFixture.offers,
    country: 'us',
    });
  }
  const schedule = $derived(Promise.resolve(scheduleDays({ busy: true })));
  const scheduleDrop = $derived(Promise.resolve(scheduleDays({ busy: true, drop: true })));
  const scheduleLater = $derived(Promise.resolve(scheduleDays({ busy: true, shift: 2 })));
  const scheduleQuiet = $derived(Promise.resolve(scheduleDays({ only: ['Slow Horses', 'Scrubs'] })));
  const scheduleTwoDays = $derived(Promise.resolve(scheduleDays().slice(0, 2)));
  const scheduleEmpty = Promise.resolve([]);
  const scheduleLoading = new Promise<readonly ScheduleDay[]>(() => {});
  const scheduleFailed = browser ? Promise.reject(new Error('demo')) : scheduleLoading;
  const schedules = $derived([
    { label: 'A busy week', schedule },
    { label: 'A season dropping today', schedule: scheduleDrop },
  { label: 'Nothing on until the day after tomorrow', schedule: scheduleLater },
    { label: 'A quiet week', schedule: scheduleQuiet },
    { label: 'Two days', schedule: scheduleTwoDays },
    { label: 'Empty', schedule: scheduleEmpty },
    { label: 'Loading', schedule: scheduleLoading },
  { label: 'Failed', schedule: scheduleFailed },
  ]);

  function watchlistSample(by: string, how: DashboardWatchlist['sort']['how']): DashboardWatchlist {
    const { datePreferences } = data;
    return {
      cards: watchlistFixture.rows.map((row) => toListItemCard(row, { sortBy: by, datePreferences })),
      total: watchlistFixture.total,
      sort: { by, how },
      scope: 'whole',
    };
  }
  let demoSort = $state<ListSort>({ by: 'added', how: 'desc' });
  let demoHide = $state<string[]>([]);
  const watchlistSorted = $derived(Promise.resolve(watchlistSample(demoSort.by, demoSort.how)));
  const pinnedStats = Promise.resolve(toListStats(watchlistFixture.rows, { withItems: true }));
  const watchlist = $derived(Promise.resolve(watchlistSample('added', 'desc')));
  const watchlistRated = $derived(Promise.resolve(watchlistSample('percentage', 'asc')));
const watchlistEmpty = Promise.resolve<DashboardWatchlist>({ cards: [], total: 0, sort: { by: 'rank', how: 'asc' }, scope: 'first' });
  const watchlistLoading = new Promise<DashboardWatchlist>(() => {});
  const watchlistFailed = browser ? Promise.reject(new Error('demo')) : watchlistLoading;
  const pinnedSmart = { kind: 'smart', id: 'hbo-dramas', owner: 'og_tester', name: 'HBO Dramas' } as const;
  const pinnedFriend = $derived({
    kind: 'personal',
    id: '1234',
    owner: 'sean',
    name: 'Criterion Essentials',
    by: 'sean',
    hide: demoHide,
  } as const);
  const pinnedList = $derived(
    watchlistSorted.then((list): PinnedList => ({ status: 'loaded', numbers: true, ...list })),
  );
  const pinnedEmpty = Promise.resolve<PinnedList>({
    status: 'loaded',
    numbers: false,
    cards: [],
    total: 0,
    sort: { by: 'rank', how: 'asc' },
    scope: 'first',
  });
  const pinnedLoading = new Promise<PinnedList>(() => {});
  const pinnedFailed = browser ? Promise.reject(new Error('demo')) : pinnedLoading;

  // The first sample is a check-in with 30 minutes to go, which history holds at its end time.
  const checkinEnd = new Date(Date.now() + 30 * 60_000).toISOString();
const recentPlays = $derived(
  Promise.resolve(
    recentlyWatchedFixture.rows.map((row, i) =>
      toRecentPlay(i === 0 ? { ...row, watched_at: checkinEnd } : row, data.datePreferences)
    ),
  ),
);
  const recentLoading = new Promise<readonly RecentPlay[]>(() => {});
  const recentFailed = browser ? Promise.reject(new Error('demo')) : recentLoading;

  function lastThirtyDays(): LastThirtyDays {
    const { timeZone, weekStartDay } = data.datePreferences;
    const now = new Date();
    const rows = lastThirtyDaysFixture.rows(dayIn(now.toISOString(), timeZone));
    const start = new Date(now.getTime() - 30 * DAY).toISOString();
    return toLastThirtyDays({ ...rows, start, slug: 'me', now, timeZone, weekStartDay });
  }
  const lastMonth = $derived(Promise.resolve(lastThirtyDays()));
  const genresOnly = $derived(lastMonth.then((stats) => ({ ...stats, chart: null, keys: [] })));
  const lastMonthLoading = new Promise<LastThirtyDays>(() => {});
  const lastMonthFailed = browser ? Promise.reject(new Error('demo')) : lastMonthLoading;

  // The fixture's week, through the real fetchers: the worker answers each window with its rows.
  const socialNow = new Date();
  const socialWorker = (input: Request | URL | string) => {
    const url = new URL(input instanceof Request ? input.url : input, 'https://api.trakt.tv');
    const start = Date.parse(url.searchParams.get('start_at') ?? '');
    const end = Date.parse(url.searchParams.get('end_at') ?? '');
    const rows = socialFeedFixture.rows(socialNow).filter(({ activity_at }) => {
      const at = Date.parse(activity_at);
      return at >= start && at <= end;
    });
    return Promise.resolve(Response.json(rows));
  };
const socialRowsFor = (period: Exclude<SocialSpan, 'today'>) =>
  fetchSocialItems({
    get: socialWorker,
    windows: socialWindows(period, socialNow, data.datePreferences.timeZone),
    datePreferences: data.datePreferences,
  });
  const social = $derived(fetchSocialFeed({
    fetch: socialWorker,
    token: 'demo',
    following: Promise.resolve(8),
    now: socialNow,
  datePreferences: data.datePreferences,
  }));
  // Seven puts four behind the "+4 watching" tile.
  const watchingNow = (count: number) => () => Promise.resolve(socialFeedFixture.live(new Date()).slice(0, count));
  const socialEmpty = Promise.resolve<SocialFeed>({ follows: true, items: [] });
  const quietWeek = () => Promise.resolve([]);
  const socialNobody = Promise.resolve<SocialFeed>({ follows: false, items: [] });
  const socialLoading = new Promise<SocialFeed>(() => {});
  const socialFailed = browser ? Promise.reject(new Error('demo')) : socialLoading;
  const socials = $derived([
    { label: 'Nobody watching now: Slow Horses featured, 5 of the 8 people you follow', feed: social, live: 0 },
    { label: 'Following 120: too small a share to feature, standouts only', feed: social, live: 0, following: 120 },
    { label: 'Today saved as the period', feed: social, live: 0, period: 'today' as const },
    { label: 'One watching now', feed: social, live: 1 },
    { label: 'Three watching now', feed: social, live: 3 },
    { label: 'Seven watching now', feed: social, live: 7 },
    { label: 'A quiet week', feed: socialEmpty, live: 0 },
  { label: 'Following nobody: not started, with a way to start', feed: socialNobody, live: 0 },
  { label: 'Following nobody in welcome mode: the team to follow', feed: socialNobody, live: 0, welcome: true },
    { label: 'Loading', feed: socialLoading, live: 0 },
  { label: 'Failed', feed: socialFailed, live: 0 },
  ].map(({ feed, live, following = 8, ...rest }) => ({
    ...rest,
    circle: new SocialCircle({
      feed,
      datePreferences: data.datePreferences,
      following,
      watching: watchingNow(live),
      rowsFor: feed === socialEmpty ? quietWeek : socialRowsFor,
    }),
  })));
  // The member whose Watchlist and Social Feed are hidden still has Watching Now and Hot in Your Network.
  const customSocial = $derived(new SocialCircle({
    feed: social,
    datePreferences: data.datePreferences,
    following: 8,
    watching: watchingNow(0),
    rowsFor: socialRowsFor,
  }));
  $effect(() => {
    const stops = [...socials.map(({ circle }) => circle), customSocial].map((circle) => circle.start());
    return () => stops.forEach((stop) => stop());
  });

const noReasons = { titles: [], likes: [], people: [] };
const recsFor = ({ type, release }: DashboardSettings['recommendations']) => {
  const items = type === 'media' ? recommendationsFixture : recommendationsFixture.filter((item) => item.type === type);
  return Promise.resolve<DashboardRecommendations>({
    type,
    release,
    items: release === 'coming_soon' ? items.map((item) => ({ ...item, why: noReasons })) : items,
  });
};
  const recsOne = Promise.resolve<DashboardRecommendations>({
    type: 'show',
    release: 'out_now',
    items: recommendationsFixture.slice(0, 1),
  });
  const recsEmpty = Promise.resolve<DashboardRecommendations>({ type: 'movie', release: 'out_now', items: [] });
  const recsLoading = new Promise<DashboardRecommendations>(() => {});
  const recsFailed = browser ? Promise.reject(new Error('demo')) : recsLoading;
  const recommendations = [
    { label: 'Shows and movies', recs: recsFor({ type: 'media', release: 'out_now' }), type: 'media', release: 'out_now' },
    { label: 'Coming Soon', recs: recsFor({ type: 'media', release: 'coming_soon' }), type: 'media', release: 'coming_soon' },
    { label: 'One title', recs: recsOne, type: 'show', release: 'out_now' },
    { label: 'Nothing to recommend', recs: recsEmpty, type: 'movie', release: 'out_now' },
    { label: 'Loading', recs: recsLoading, type: 'media', release: 'out_now' },
    { label: 'Failed', recs: recsFailed, type: 'media', release: 'out_now' },
  ] as const;

  // Smart picks come without reasons, so Why this? loads them on its first open.
  const smartPick = recommendationsFixture.at(0);
const reasonsAfter = (result: (typeof recommendationsFixture)[number]['why'] | null) => () =>
  new Promise<typeof result>((done) => setTimeout(() => done(result), 1200));
  const smartReasons = [
  { label: 'Loads its reasons', load: reasonsAfter(smartPick?.why ?? null) },
  { label: 'Free: one title', load: reasonsAfter({ titles: smartPick?.why.titles.slice(0, 1) ?? [], likes: [], people: [] }) },
  { label: 'Free: one person', load: reasonsAfter({ titles: [], likes: [], people: smartPick?.why.people.slice(0, 1) ?? [] }) },
  { label: 'No reasons', load: reasonsAfter({ titles: [], likes: [], people: [] }) },
  { label: 'Failed', load: reasonsAfter(null) },
  ] as const;

  // A member's saved settings: Up Next by completion with favorites only, finales from yesterday, and the Watchlist and
  // Social Feed hidden. The fetchers apply the rest (worker sorts, season posters, the ignore switches).
  const custom = toDashboardSettings({
    settings: {
      browsing: {
        progress: {
          on_deck: { sort: 'completed', sort_how: 'asc', only_favorites: true }
        },
        watchnow: { favorites: ['us-netflix', 'us-hulu', 'us-max'] }
      }
    },
    prefs: {
      ...dashboardPrefs.defaults,
      upcoming_filter: 'finales',
      upcoming_start_day: 'yesterday',
      hide_list: true,
    hide_network: true,
  },
  });
  const customUpNext = fetchUpNext({ api: upNextClient, username: 'me', settings: custom.upNext });

  function customScheduleDays(): ScheduleDay[] {
    const { timeZone } = data.datePreferences;
    const today = dayIn(new Date().toISOString(), timeZone);
    const start = scheduleStart(today, custom.schedule.startDay);
    // The fixture's finales, moved so the first lands yesterday.
  const rows = scheduleFixture.rows(dayIn(new Date(Date.now() - 4 * DAY).toISOString(), timeZone))
    .filter(({ episode, movie }) => movie || episode?.episode_type?.endsWith('finale'));
    return toScheduleDays({
      days: upcomingDays({ items: toCalendarItems(rows), start, timeZone, count: 5 }),
      today,
      datePreferences: data.datePreferences,
      offers: scheduleFixture.offers,
    country: 'us',
    });
  }
  const customSchedule = $derived(Promise.resolve(customScheduleDays()));

  const hiddenNames = Object.entries({
    Watchlist: custom.hidden.watchlist,
    'Social Feed': custom.hidden.socialFeed
  }).flatMap(([name, hidden]) => hidden ? [name] : []);
</script>

<Specimen title="Up Next" bleed
  note="Hover a progress bar for its exact ticks; each show skipped an episode halfway. Signed in, mark an episode watched to see its card offer the next one.">
  <div class="states">
    <Variant label="Shows to watch next">
      <UpNextPanel upNext={sample} username="me" settings={defaults.upNext} />
    </Variant>
    <Variant label="Last episodes watched: a show that ended, one coming back">
      <UpNextPanel upNext={caughtUpSample} username="me" settings={defaults.upNext} />
    </Variant>
    <Variant label="Empty: not started, with a way to start">
      <UpNextPanel upNext={empty} username="me" settings={defaults.upNext} />
    </Variant>
    <Variant label="Empty in welcome mode: starter picks instead">
      <UpNextPanel upNext={empty} username="me" settings={defaults.upNext} welcome />
    </Variant>
    <Variant label="Loading">
      <UpNextPanel upNext={loading} username="me" settings={defaults.upNext} />
    </Variant>
    <Variant label="Failed">
      <UpNextPanel upNext={failed} username="me" settings={defaults.upNext} />
    </Variant>
  </div>
</Specimen>

<Specimen title="Upcoming Schedule" bleed
  note="Hover an entry for its poster. The dropdowns reload the same sample, so nothing is saved.">
  <div class="states">
    {#each schedules as { label, schedule: days } (label)}
      <Variant label={label}>
        <SchedulePanel
          schedule={days}
          filter={defaults.schedule.filter}
          movies={defaults.schedule.movies}
          onpick={() => days}
        />
      </Variant>
    {/each}
  </div>
</Specimen>

<Specimen title="Pinned list" bleed
  note="A list pinned from its page's tack. The title links to the list, with its tags after it. On the right: Watched and Collected read the whole list against your library, the sort (try it) re-reads the posters, whose second line follows the sort, each with its rank as this list shows its numbers (any list sorted by rank does too), and the eye's Hide toggles (try them) drop items from the whole list. A list the viewer can no longer see renders nothing; the customize popup marks it.">
  <div class="states">
    <Variant label="Someone else's list">
      <PinnedListPanel pin={pinnedFriend} list={pinnedList} stats={pinnedStats}
        datePreferences={data.datePreferences} onsort={(sort) => (demoSort = sort)}
        onhide={(hide) => (demoHide = hide)} />
    </Variant>
    <Variant label="Empty">
      <PinnedListPanel pin={pinnedSmart} list={pinnedEmpty} stats={null}
        datePreferences={data.datePreferences} onsort={() => {}} onhide={() => {}} />
    </Variant>
    <Variant label="Loading">
      <PinnedListPanel pin={pinnedSmart} list={pinnedLoading} stats={null}
        datePreferences={data.datePreferences} onsort={() => {}} onhide={() => {}} />
    </Variant>
    <Variant label="Failed">
      <PinnedListPanel pin={pinnedSmart} list={pinnedFailed} stats={null}
        datePreferences={data.datePreferences} onsort={() => {}} onhide={() => {}} />
    </Variant>
  </div>
</Specimen>

<Specimen title="Watchlist" bleed note="Starts in the watchlist's own sort; the sort menu and arrow change it for the panel alone, and the posters' second line follows the sort. The eye's Hide options read the whole watchlist and drop items from it.">
  <div class="states">
    <Variant label="Added Date, newest first">
      <WatchlistPanel
        watchlist={watchlistSorted}
        username="me"
        datePreferences={data.datePreferences}
        onsort={(sort) => (demoSort = sort)}
        hide={demoHide}
        onhide={(hide) => (demoHide = hide)}
      />
    </Variant>
    <Variant label="Trakt Percentage">
      <WatchlistPanel watchlist={watchlistRated} username="me"
        datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Empty: not started, with a way to start">
      <WatchlistPanel watchlist={watchlistEmpty} username="me" datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Empty in welcome mode: starter picks instead">
      <WatchlistPanel watchlist={watchlistEmpty} username="me" datePreferences={data.datePreferences} welcome />
    </Variant>
    <Variant label="Loading">
      <WatchlistPanel watchlist={watchlistLoading} username="me" datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Failed">
      <WatchlistPanel watchlist={watchlistFailed} username="me" datePreferences={data.datePreferences} />
    </Variant>
  </div>
</Specimen>

<Specimen title="Last 30 Days" bleed
  note="Hover a day's bar for what was watched. With nothing watched it hides itself, as OG's did.">
  <div class="states">
    <Variant label="Plays and genres">
      <LastThirtyDaysPanel stats={lastMonth} />
    </Variant>
    <Variant label="Genres alone, as OG showed them without the chart">
      <LastThirtyDaysPanel stats={genresOnly} />
    </Variant>
    <Variant label="Loading">
      <LastThirtyDaysPanel stats={lastMonthLoading} />
    </Variant>
    <Variant label="Failed">
      <LastThirtyDaysPanel stats={lastMonthFailed} />
    </Variant>
  </div>
</Specimen>

<Specimen title="Recently Watched" bleed
  note="A check-in shows at its end time, so the first play is 30 minutes ahead.">
  <div class="states">
    <Variant label="With a check-in">
      <RecentlyWatchedPanel plays={recentPlays} username="me" datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Empty: not started, with a way to start">
      <RecentlyWatchedPanel plays={Promise.resolve([])} username="me" datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Empty in welcome mode: starter picks instead">
      <RecentlyWatchedPanel plays={Promise.resolve([])} username="me" datePreferences={data.datePreferences}
        welcome />
    </Variant>
    <Variant label="Loading">
      <RecentlyWatchedPanel plays={recentLoading} username="me" datePreferences={data.datePreferences} />
    </Variant>
    <Variant label="Failed">
      <RecentlyWatchedPanel plays={recentFailed} username="me" datePreferences={data.datePreferences} />
    </Variant>
  </div>
</Specimen>

<Specimen title="Social Feed" bleed
  note="Three panels that move and hide on their own, sharing one feed. Watching Now is its own panel while anyone is, with the pulsing live dot as its mark: three cards, and More adds a row. Hover a count for what it counts, and a face for their name. By title, Kristin's titles past two fold into one poster that opens her history. Hot in Your Network is a panel of its own, with a slowly flickering flame as its mark, with a period from today to a month (the week by default): it features the title the most people you follow are on, once it's 5 or more people and 5% of who you follow; rest the mouse on its banner for who did what. Up to three story cards of 3 or more follow, each with its reason's tag and band. Under each poster: what they did and when. A tag over its bottom-left corner says what stands out: a premiere or finale, a rating of 9 or 10, a binge of 3 or more episodes, or several friends. Rest the mouse on a poster for who did what; what each one watched links to their history for the period. The Social Feed opens on the week; its Period pick is saved to this browser and comes back on the next visit.">
  <div class="states">
    {#each socials as { label, circle, welcome, period } (label)}
      <Variant label={label}>
        <WatchingNowPanel {circle} />
        <HotInNetworkPanel {circle} />
        <SocialFeedPanel {circle} username="me" welcome={welcome} {period} />
      </Variant>
    {/each}
  </div>
</Specimen>

<Specimen title="Recommendations" bleed note="The Type dropdown switches between shows, movies or both, and Release between what's out now and what's coming soon. Coming Soon picks come without a Why this?.">
  <div class="states">
    {#each recommendations as { label, recs, type, release } (label)}
      <Variant label={label}>
        <RecommendationsPanel
          recommendations={recs}
          type={type}
          release={release}
          onpick={recsFor}
        />
      </Variant>
    {/each}
  </div>
</Specimen>

{#if smartPick}
  <Specimen title="Why this? on a Smart pick"
    note="Open Why this?: the reasons shimmer for a moment, then land, with the people behind the pick under You keep watching. Free members get one reason: a title, or a person when no title explains the pick. A failed load retries on the next open.">
    <div class="why-states">
      {#each smartReasons as { label, load } (label)}
        <Variant label={label}>
          <RecommendationSpotlight
            item={{ ...smartPick, why: { titles: [], likes: [], people: [] } }}
            index={0}
            total={20}
            mixed={false}
            onstep={() => {}}
            reasons
            loadReasons={load}
          />
        </Variant>
      {/each}
    </div>
  </Specimen>
{/if}

<Specimen title="With dashboard settings" bleed
  note="A member's saved settings: Up Next by completion % with only favorites, and the schedule's finales from yesterday.">
  <p class="hidden-note">The {hiddenNames.join(' and ')} panels are hidden, so they're left out.</p>
  <div class="states">
    <UpNextPanel upNext={customUpNext} username="me" settings={custom.upNext} />
    <SchedulePanel schedule={customSchedule} filter={custom.schedule.filter} movies={custom.schedule.movies}
      onpick={() => customSchedule} />
    {#if !custom.hidden.watchlist}
      <WatchlistPanel
        watchlist={watchlist}
        username="me"
        datePreferences={data.datePreferences}
      />
    {/if}
    <WatchingNowPanel circle={customSocial} />
    <HotInNetworkPanel circle={customSocial} />
    {#if !custom.hidden.socialFeed}
      <SocialFeedPanel circle={customSocial} username="me" />
    {/if}
    <RecentlyWatchedPanel plays={recentPlays} username="me" datePreferences={data.datePreferences} />
  </div>
</Specimen>

<style>
  /* At the spotlight's width on the dashboard, one state under another. */
  .why-states {
    display: grid;
    grid-template-columns: var(--recommendations-layout);
    gap: calc(var(--gutter) * 2) var(--recommendations-layout-gap);

    & > :global(figure) {
      grid-column: 1;
    }
  }

  /* Room for the pill that hangs under each panel, and captions lined up with the canvas. */
  .states {
    display: grid;
    gap: calc(var(--gutter) * 2);
    padding-block: var(--gutter) calc(var(--gutter) * 2);

    & :global(figcaption) {
      padding-inline: var(--design-canvas-padding);
    }
  }

.hidden-note {
  margin: 0;
  padding: var(--gutter) var(--design-canvas-padding) 0;
  color: var(--color-text-muted);
}
</style>
