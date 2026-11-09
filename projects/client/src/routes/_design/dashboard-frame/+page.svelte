<script lang="ts">
import DashboardCustomizer from '#lib/components/dashboard/DashboardCustomizer.svelte';
import { mediaImage } from '#lib/images/mediaImage.ts';
import DashboardGreeting from '#lib/components/dashboard/DashboardGreeting.svelte';
import { type DashboardLayout, dashboardPrefs } from '#lib/dashboard/dashboardPrefs.ts';
import { pinKey } from '#lib/dashboard/listPins.ts';
import DemoButton from '#lib/design/DemoButton.svelte';
import RecapRibbon from '#lib/components/dashboard/RecapRibbon.svelte';
import RecapSplitTip from '#lib/components/dashboard/RecapSplitTip.svelte';
import TooltipBox from '#lib/components/tooltip/TooltipBox.svelte';
import StatsPanel from '#lib/components/dashboard/StatsPanel.svelte';
import type { RecapSpan } from '#lib/dashboard/RecapRibbon.ts';
import type { RecapSplit, RecapSplitState } from '#lib/dashboard/RecapSplit.ts';
import { recapWindows } from '#lib/dashboard/recapWindows.ts';
import { toRecapRibbon } from '#lib/dashboard/toRecapRibbon.ts';
import DashboardInbox from '#lib/components/dashboard/DashboardInbox.svelte';
import Specimen from '#lib/design/Specimen.svelte';
import Variant from '#lib/design/Variant.svelte';
import { dashboardFrameFixture as sample } from '#lib/dashboard/dashboardFrameFixture.ts';
import type { UserStatsResponse } from '@trakt/api';
import { toStatsPanel } from '#lib/dashboard/toStatsPanel.ts';
import { dayIn } from '#lib/utils/dayIn.ts';
import { formatDate } from '#lib/utils/formatDate.ts';
import type { WatchingNow } from '#lib/users/WatchingNow.ts';
import { newMember, nothingWatched, pastTheWall } from './fixtures.ts';

const { data } = $props();

const today = dayIn(new Date().toISOString(), 'UTC');
const month = Number(today.slice(5, 7));
const busy = [1900, 1400, 2200, 1700, 1500, 2000, 2600, 2300, 1834, 1200, 1500, 2100].slice(0, month - 1);
const quietMonths = busy.map(() => 0);
const spans = recapWindows({ now: new Date(), timeZone: 'UTC' });
const recapsOf = (plays: number[]) => Promise.resolve(toRecapRibbon({ today, plays, spans, slug: 'og_tester' }));

// About one play in eight is a movie, and a show runs about nine episodes a month. Past 1,000 plays, only the plays.
const splitOf = (plays: number): RecapSplit => {
  const movies = Math.round(plays / 8);
  const episodes = plays - movies;
  return {
    episodes: { plays: episodes, titles: episodes > 1000 ? null : Math.max(1, Math.round(episodes / 9)) },
    movies: { plays: movies, titles: movies > 1000 ? null : movies },
  };
};
// The card's split for a span of the busy year, after a beat so the shimmer shows.
const splitBy = (plays: readonly number[], windows: readonly RecapSpan[]) => (span: RecapSpan) => {
  const index = windows.findIndex(({ start, end }) => start === span.start && end === span.end);
  const count = index < 0 ? plays.reduce((sum, n) => sum + n, 0) : (plays[index] ?? 0);
  return new Promise<RecapSplit>((resolve) => setTimeout(() => resolve(splitOf(count)), 600));
};
const tips: { label: string; plays: number; state: RecapSplitState }[] = [
  { label: 'Loading', plays: 52, state: { status: 'loading' } },
  { label: 'Loaded', plays: 52, state: { status: 'loaded', split: {
    episodes: { plays: 47, titles: 8 },
    movies: { plays: 5, titles: 5 },
  } } },
  { label: 'Past 1,000 plays: plays only', plays: 1834, state: { status: 'loaded', split: splitOf(1834) } },
  { label: 'Failed', plays: 52, state: { status: 'failed' } },
];
const isFresh = (stats: Pick<UserStatsResponse, 'movies' | 'episodes'>) =>
  stats.movies.plays + stats.episodes.plays === 0;

// Twelve days ago, at a fixed time so the server and the browser print the same minute.
const joinedAt = `${dayIn(new Date(Date.now() - 12 * 86_400_000).toISOString(), 'UTC')}T20:41:00Z`;
const newSince = $derived(formatDate(joinedAt, { ...data.datePreferences, time: true }));
const memberSince = 'Aug 20, 2020 12:23 PM';

const greetings = $derived([
  {
    label: 'A heavy user',
    user: sample.user,
    since: memberSince,
    stats: sample.stats,
    recaps: recapsOf([...busy, 312]),
    split: splitBy([...busy, 312], spans),
  },
  {
    label: 'Stats without progress, recaps still loading',
    user: sample.user,
    since: memberSince,
    stats: { ...sample.stats, progress: null },
    recaps: new Promise<never>(() => {}),
    split: splitBy([], spans),
  },
  {
    label: 'Ten titles watched, just past the welcome wall',
    user: newMember,
    since: newSince,
    stats: pastTheWall,
    recaps: recapsOf([...quietMonths, pastTheWall.total_plays]),
    split: splitBy([...quietMonths, pastTheWall.total_plays], spans),
  },
  {
    label: 'Not VIP, with a chosen cover',
    user: { ...newMember, coverUrl: 'https://media.trakt.tv/images/shows/000/099/080/fanarts/full/a049f455c1.jpg.webp' },
    since: newSince,
    stats: pastTheWall,
    recaps: recapsOf([...quietMonths, pastTheWall.total_plays]),
    split: splitBy([...quietMonths, pastTheWall.total_plays], spans),
  },
  {
    label: 'Nothing watched yet, after skipping the welcome wall',
    user: newMember,
    since: newSince,
    stats: nothingWatched,
    recaps: recapsOf([...quietMonths, 0]),
    split: splitBy([...quietMonths, 0], spans),
  },
]);

// In January the strip shows last year under its Year in Review.
const lastYear = [1900, 1400, 2200, 1700, 1500, 2000, 2600, 2300, 1834, 1200, 1500, 2100];
const lastYearSpans = recapWindows({ now: new Date('2027-01-05T12:00:00Z'), timeZone: 'UTC' });
const january = Promise.resolve(toRecapRibbon({
  today: '2027-01-05',
  plays: lastYear,
  spans: lastYearSpans,
  slug: 'og_tester',
}));
const watching: WatchingNow = {
  action: 'checkin',
  item: { type: 'episode', id: 2_534_874 },
  showId: 139_960,
  title: 'The Boys',
  episode: { number: '1x05', title: 'Good for the Soul' },
  href: '/shows/the-boys-2019/seasons/1/episodes/5',
  fanartUrl: mediaImage({ type: 'show', id: 99080, slot: 'fanart', size: 'full' }),
  stillUrl: mediaImage({ type: 'show', id: 99080, slot: 'fanart', size: 'medium' }),
  endsAt: new Date(Date.now() + 31 * 60_000).toISOString(),
  runtime: 60,
};
const inboxes = [
  { label: 'One request', requests: sample.requests.slice(0, 1) },
  { label: 'Three, the most that show as boxes', requests: sample.requests.slice(0, 3) },
  { label: 'Six, folded into the summary line', requests: sample.requests },
];

// A member who moved Recommendations to the top, hid Last 30 Days and pinned three lists: their own smart list, a
// friend's list and one they can no longer see.
const pins: DashboardLayout['pins'] = [
  { kind: 'smart', id: 'unwatched-90s-sci-fi', owner: 'sean', name: "90s sci-fi I haven't seen" },
  { kind: 'personal', id: '1234', owner: 'justin', name: 'Criterion Essentials', by: 'justin' },
  { kind: 'personal', id: '5678', owner: 'gone', name: 'Horror Marathon', by: 'someone' },
];
let customizing = $state(false);
let layout = $state<DashboardLayout>(
  dashboardPrefs.arrange({
    order: ['recommendations', ...dashboardPrefs.defaults.order.filter((panel) => panel !== 'recommendations')],
    hidden: Object.fromEntries(
      dashboardPrefs.TOGGLES.map((part) => [part, part === 'lastThirtyDays']),
    ) as DashboardLayout['hidden'],
    pins,
  }),
);
const gone = new Set([pinKey(pins[2] as DashboardLayout['pins'][number])]);
</script>

<Specimen title="Greeting and recap ribbon" bleed
  note="Each greeting carries its stats panel. With nothing watched, each stat names its first milestone instead. Hover a month or the year for its split. Hover a greeting, or tab to it, for the pencil that opens Customize your dashboard.">
  <div class="states">
    {#each greetings as { label, user, since, stats, recaps, split } (label)}
      <Variant {label}>
        <div>
          <DashboardGreeting {user} memberSince={since} watching={null} oncustomize={() => (customizing = true)}>
            <StatsPanel panel={toStatsPanel(stats)} slug={user.slug} fresh={isFresh(stats)} />
          </DashboardGreeting>
          <RecapRibbon {recaps} {split} />
        </div>
      </Variant>
    {/each}
  </div>
</Specimen>

<Specimen title="Customize your dashboard"
  note="Opened from the greeting's pencil. Stats and Monthly Recaps sit on top with no grip: they always come first, so they only show or hide. Drag a grip, or focus it and use the up and down arrows, to move a section; click a section to show or hide it. A pinned list keeps to one line: its name, cut short when long, then its tags and owner (or No longer available) on the right, and the orange tack in the grip's place unpins it. On the dashboard each change shows behind the popup and saves to the browser; Reset puts back OG's order with everything on.">
  <DemoButton onclick={() => (customizing = true)}>Open</DemoButton>
  <DashboardCustomizer bind:open={customizing} {layout} {gone} onchange={(next) => (layout = next)} />
</Specimen>

<Specimen title="Recaps in January" bleed note="In January the strip shows last year under its Year in Review.">
  <RecapRibbon recaps={january} split={splitBy(lastYear, lastYearSpans)} />
</Specimen>

<Specimen title="Recap hover card" note="A month's plays in episodes and movies. Past 1,000 plays the shows and movies go uncounted.">
  <div class="tips">
    {#each tips as { label, plays, state } (label)}
      <Variant {label}>
        <span class="tip" style:--month-accent="var(--color-season-halloween)">
          <TooltipBox side="bottom">
            <RecapSplitTip heading="October 2026 so far" {plays} {state}
              onretry={() => {}} />
          </TooltipBox>
        </span>
      </Variant>
    {/each}
  </div>
</Specimen>

<Specimen title="Checked in" bleed note="The greeting while you're checked in to an episode.">
  <DashboardGreeting user={sample.user} {memberSince} {watching}>
    <StatsPanel panel={toStatsPanel(sample.stats)} slug={sample.user.slug} />
  </DashboardGreeting>
</Specimen>

<Specimen title="Counting stats" bleed
  note="For an account the API keeps no stats for, og counts them itself and the panel streams in. Its labels hold their places until then.">
  <DashboardGreeting user={sample.user} {memberSince} watching={null}>
    <StatsPanel panel={null} slug={sample.user.slug} />
  </DashboardGreeting>
</Specimen>

<Specimen title="Follow requests" bleed note="Approve, Deny and Block answer on this page only. Review opens the six.">
  <div class="states">
    {#each inboxes as { label, requests } (label)}
      <Variant {label}>
        <DashboardInbox {requests} />
      </Variant>
    {/each}
  </div>
</Specimen>

<style>
.tips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--gutter);
}

.tip {
  display: inline-block;
}

.states {
  display: grid;
  gap: var(--gutter);
  padding-block: var(--gutter);

  & :global(figcaption) {
    padding-inline: var(--design-canvas-padding);
  }
}
</style>
