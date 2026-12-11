<script lang="ts">
import { watchLock } from './watchLock.ts';
import { requireSignIn } from '#lib/auth/requireSignIn.ts';
import { episodeBatchState } from '#lib/components/history/episodeBatchState.ts';
import { page } from '$app/state';
import { rawApiFetch } from '#lib/api/rawApiFetch.ts';
import { overlay } from '#lib/overlay/overlay.ts';
import { refreshSoon } from '#lib/overlay/refreshSoon.ts';
import { checkin } from '#lib/components/checkin/checkin.svelte.ts';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import VisibilityControl from '#lib/components/visibility/VisibilityControl.svelte';
import SummaryActionMenu from '#lib/components/summary/SummaryActionMenu.svelte';
import arrowRotateLeft from '#lib/icons/solid/arrow-rotate-left.svg?raw';
import circleMinus from '#lib/icons/regular/circle-minus.svg?raw';
import historyIcon from '#lib/icons/solid/clock-rotate-left.svg?raw';
import progressIcon from '#lib/icons/solid/bars-progress.svg?raw';
import WatchPopover from '#lib/components/history/WatchPopover.svelte';
import { loadWatchEpisodes } from '#lib/components/history/loadWatchEpisodes.ts';
import { loadUpTo, upToEpisodes } from '#lib/components/history/loadUpTo.ts';
import type { UpTo } from '#lib/components/history/episodesUpTo.ts';
import { episodeNumber } from '#lib/components/media/episodeTags.ts';
import { fetchLatestPlay } from '#lib/components/history/fetchLatestPlay.ts';
import { watchMedia } from '#lib/components/history/watchMedia.ts';
import { watchAction } from '#lib/components/history/watchAction.ts';
import type { HistoryPlay } from '#lib/components/history/HistoryPlay.ts';
import type { WatchTarget } from '#lib/components/history/WatchTarget.ts';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import PlaysTip from '#lib/components/media/PlaysTip.svelte';
import { playsHistoryHref } from '#lib/components/media/playsHistoryHref.ts';
import ProgressTip from '#lib/components/media/ProgressTip.svelte';
import Icon from '#lib/icons/Icon.svelte';
import checkThick from '#lib/icons/trakt/check-thick.svg?raw';
import backward from '#lib/icons/solid/backward.svg?raw';
import { countLabel } from '#lib/utils/countLabel.ts';
import { formatDate } from '#lib/utils/formatDate.ts';
import { formatRuntime } from '#lib/utils/formatRuntime.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';
import TipLines from '#lib/components/tooltip/TipLines.svelte';
import { ONE_CLICK_WATCH } from '#lib/settings/oneClickOptions.ts';

interface Props {
  target: WatchTarget;
  variant?: 'summary' | 'card';
  small?: boolean;
  play?: HistoryPlay;
  onremove?: (play?: HistoryPlay) => void;
  onsave?: (watchedAt: string | null) => void;
  /** Left off where the card draws its progress bar itself, so the card tooltip doesn't repeat it. */
  progressTipBar?: boolean;
  /** Sample data for the design demo: what "Up to here" adds, in place of the viewer's progress. */
  sampleUpTo?: UpTo;
}
const { target, variant = 'card', small = false, play, onremove, onsave, progressTipBar = true, sampleUpTo }: Props =
  $props();
let busy = $state(false);
let prompt = $state<WatchPopover>();
let upTo = $state<UpTo>();
// A grouped calendar card counts just its own episodes.
const viewerState = $derived(
  target.onlyEpisodeIds && target.season
    ? episodeBatchState(target.onlyEpisodeIds.map((id) => overlay.state('episode', id, target.season)))
    : overlay.state(target.type, target.id, target.season),
);
const dates = $derived(page.data.datePreferences);
const rewatching = $derived(
  viewerState.rewatching && page.data.settings?.browsing?.rewatching?.adjust_percentage !== false,
);
const completed = $derived(
  rewatching ? viewerState.rewatchedEpisodes ?? viewerState.watchedEpisodes : viewerState.watchedEpisodes,
);
const plays = $derived(rewatching ? viewerState.rewatchedPlays ?? viewerState.watchedPlays : viewerState.watchedPlays);
const fill = $derived(
  quickIconFill({
    state: viewerState,
    adjustRewatching: page.data.settings?.browsing?.rewatching?.adjust_percentage,
    airedEpisodes: target.airedEpisodes,
    runtime: target.runtime,
    datePreferences: dates,
  }),
);
const plural = $derived(target.type === 'show' || target.type === 'season');
const ticks = $derived(
  Array.from(
    { length: target.airedEpisodes ?? 0 },
    (_, index) => target.episodeIds?.length === target.airedEpisodes ? target.episodeIds?.at(index) : undefined,
  ),
);
const defaultAt = $derived(page.data.oneClick?.watch);
// The date one click adds with, when the member picked one and a click adds rather than asks or removes.
const oneClickDate = $derived.by(() => {
  const action = watchAction({ fill: onremove ? 1 : fill.watched, force: false, defaultAt, rewatchNext: target.rewatchNext });
  return action === defaultAt ? ONE_CLICK_WATCH.find(({ value }) => value === action)?.label : undefined;
});
const { type, id } = $derived(target);
const oncheckin = $derived(
  variant === 'card' && (type === 'movie' || type === 'episode') && target.released !== false &&
    !page.data.settings?.browsing?.hide_watching_now
    ? () => void checkin.open({ type, id })
    : undefined,
);
const historyHref = $derived(
  `/users/me/history${
    target.type === 'movie'
      ? `?movie=${target.id}`
      : target.type === 'episode'
      ? `?episode=${target.id}`
      : target.type === 'season'
      ? `/episodes?season=${target.id}`
      : `/episodes?show=${target.id}`
  }`,
);
const label = $derived(
  (fill.watched > 0 || rewatching)
    ? plural
      ? `${Math.floor(fill.watched * 100)}% ${rewatching ? 'rewatched' : 'watched'}`
      : countLabel(viewerState.plays ?? 1, 'play')
    : 'Add to history',
);
const started = $derived(fill.watched > 0 || Boolean(rewatching));
const percent = $derived(plural && started ? `${Math.floor(fill.watched * 100)}%` : undefined);
const hasHistory = $derived((viewerState.watchedEpisodes ?? 0) > 0 || fill.watched > 0);
const progressShow = $derived(target.type === 'show' ? target.id : target.type === 'season' ? target.season?.show : undefined);
const progressHref = $derived(
  hasHistory && progressShow && page.data.user && `/users/${page.data.user.slug}/progress?show=${progressShow}`,
);
const showActions = $derived(
  target.type === 'show' && (viewerState.watchedEpisodes ?? 0) > 0 && Boolean(page.data.user),
);
const dropped = $derived(target.type === 'show' && Boolean(viewerState.dropped));
const locked = $derived(watchLock(target, hasHistory));
const request = (path: string, body?: unknown) =>
  rawApiFetch({
    fetch: path.startsWith('/search/') ? globalThis.fetch : viewerFetch(),
    path,
    init: body === undefined
      ? undefined
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  });
// History rows know their play. Elsewhere a movie or episode removes its most recent one.
const removePlay = $derived(
  play && onremove
    ? play
    : !onremove && (type === 'movie' || type === 'episode')
    ? () => fetchLatestPlay({ target: { type, id }, request })
    : undefined,
);
const upToSummary = $derived.by(() => {
  const first = upTo?.episodes.at(0);
  const last = upTo?.episodes.at(-1);
  if (!upTo || !first || !last) return undefined;
  return {
    count: upTo.episodes.length,
    range: `${episodeNumber(first, undefined)} to ${episodeNumber(last, undefined)}`,
    skipped: upTo.skipped,
  };
});
async function watch(
  watchedAt: string | null,
  force: boolean,
  onlyPlay?: HistoryPlay | (() => Promise<HistoryPlay>),
  many = false,
) {
  const show = target.season?.show;
  const episodes = upTo?.episodes;
  if (busy) return;
  busy = true;
  try {
    const saved = await watchMedia({
      target,
      watchedAt,
      play: onlyPlay,
      force,
      overlay,
      request,
      notify: toast,
      episodes: () => loadWatchEpisodes({ target, fetch: viewerFetch() }),
      confirm: (count) => prompt?.confirm({ count, title: target.title }) ?? Promise.resolve(false),
      upTo: many && show !== undefined && episodes ? () => upToEpisodes({ show, episodes }) : undefined,
    });
    if (saved && watchedAt === null) onremove?.(onlyPlay ? play : undefined);
    if (saved) onsave?.(watchedAt);
    if (saved) refreshSoon();
  } finally {
    busy = false;
  }
}
async function remaining() {
  if (!['now', 'released', 'unknown'].includes(defaultAt ?? '')) return false;
  await watch(defaultAt ?? 'now', false);
  return true;
}
// Asked fresh each time the prompt opens, so a write since the last open counts. The switch shows once it's in.
function checkUpTo() {
  upTo = sampleUpTo;
  if (sampleUpTo) return;
  const episode = target.season?.episode;
  if (target.type !== 'episode' || onremove || episode === undefined || !target.season) return;
  const { show, number: season } = target.season;
  loadUpTo({ episode: { show, season, number: episode }, fetch: viewerFetch() })
    .then((found) => (upTo = found))
    .catch(() => (upTo = undefined));
}
async function open(force: boolean): Promise<'date' | 'remove' | 'partial' | null> {
  if (!(await requireSignIn())) return null;
  const action = watchAction({ fill: onremove ? 1 : fill.watched, force, defaultAt, rewatchNext: target.rewatchNext });
  if (action === 'date' || action === 'remove') checkUpTo();
  if (action === 'date' || action === 'remove' || action === 'partial') return action;
  await watch(action, false);
  return null;
}
</script>

<!-- Filtered history routes are built from media ids. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<WatchPopover bind:this={prompt}
  label={onremove ? 'Remove from history' : variant === 'summary' ? label : 'Add to watched history'}
  {variant} {small} {busy} {plural} {locked}
  fill={onremove ? 1 : fill.watched} selected={Boolean(onremove) || started}
  datePreferences={dates}
  tooltip={variant === 'card' ? fill.tips.watched || fill.tips.plays ? watchedTip : oneClickDate ? oneClickTip : fill.titles.watched ?? (onremove ? 'Remove from history' : 'Add to watched history') : undefined}
  summary={{ icon: viewerState.rewatching ? backward : checkThick, iconShift: viewerState.rewatching ? undefined : 'var(--quick-icon-trakt-shift)', text: percent ? rewatching ? 'rewatched' : 'watched' : label, percent, detail: started ? detail : undefined }}
  more={hasHistory || dropped ? more : undefined}
  onremovePlay={removePlay ? () => void watch(null, false, removePlay) : undefined}
  onopen={open} onwatch={(at, force, many) => watch(at, force, undefined, many)} upTo={upToSummary}
  onremaining={remaining} {oncheckin}
  oninvalid={() => toast.error('Invalid date format, please use the date picker.')}>
  {#snippet trigger()}
    {#if viewerState.rewatching}<span class="rewatching-glyph"><Icon svg={backward} /></span>{:else}<span class="trakt-glyph"><Icon svg={checkThick} /></span>{/if}
  {/snippet}
</WatchPopover>
{#snippet detail()}
  {#if plural}{completed} / {target.airedEpisodes} eps &mdash; {countLabel(plays ?? 0, 'play')} {#if target.runtime}<em>({formatRuntime((plays ?? 0) * target.runtime)})</em>{/if}
  {:else if viewerState.lastWatchedAt}{viewerState.lastWatchedAt.startsWith('1970-01-01') ? 'Unknown date' : formatDate(viewerState.lastWatchedAt, { ...dates, time: true })}{/if}
{/snippet}
{#snippet oneClickTip()}<span class="one-click-tip"><TipLines text={`${fill.titles.watched ?? 'Add to watched history'}\n${oneClickDate}`} /></span>{/snippet}
{#snippet watchedTip()}{@const href = playsHistoryHref(page.data.user?.slug, target)}{#if fill.tips.watched}<ProgressTip
      progress={fill.tips.watched} bar={progressTipBar} {href} />{:else if fill.tips.plays}<PlaysTip plays={fill.tips.plays} {href} />{/if}{/snippet}
{#snippet more()}
  <SummaryActionMenu>
    {#snippet children(close)}
      {#if progressHref}<a href={progressHref}><Icon svg={progressIcon} fixedWidth />View progress</a>{/if}
      {#if hasHistory}<a href={historyHref}><Icon svg={historyIcon} fixedWidth />View history</a>{/if}
      {#if (showActions || dropped) && hasHistory}<hr />{/if}
      {#if showActions && viewerState.rewatching}
        <VisibilityControl target={{ ...target, type: 'show' }} action="unrewatch" variant="menu" onsaving={close}>
          <Icon svg={arrowRotateLeft} fixedWidth />Undo rewatching
        </VisibilityControl>
      {:else if showActions}
        <VisibilityControl target={{ ...target, type: 'show' }} action="rewatch" variant="menu" onsaving={close}>
          <Icon svg={backward} fixedWidth />Rewatch
        </VisibilityControl>
      {/if}
      {#if dropped}
        <VisibilityControl target={{ ...target, type: 'show' }} action="restore" variant="menu" onsaving={close}>
          <Icon svg={arrowRotateLeft} fixedWidth />Undrop
        </VisibilityControl>
      {:else if showActions}
        <VisibilityControl target={{ ...target, type: 'show' }} action="drop" variant="menu" onsaving={close}>
          <Icon svg={circleMinus} fixedWidth />Drop
        </VisibilityControl>
      {/if}
    {/snippet}
  </SummaryActionMenu>
{/snippet}
{#if variant === 'summary' && plural && started && target.airedEpisodes}
  <a class="watch-progress" href={progressHref || historyHref} aria-label={fill.titles.watched}>
    {#each ticks as id, index (index)}<span class:done={id === undefined ? index < (completed ?? 0) : rewatching && viewerState.rewatchingAt ? (overlay.state('episode', id).lastWatchedAt ?? '') >= viewerState.rewatchingAt : overlay.state('episode', id).watched}></span>{/each}
  </a>
{/if}

<style>
/* Centers the Trakt-font glyph in the quick-icon bar without adding a box around it. */
.trakt-glyph {
  display: contents;
  --icon-shift: var(--quick-icon-trakt-shift);
}
/* The solid backward arrows, sized and nudged like the signed-out quick icon's. */
.rewatching-glyph {
  display: contents;
  font-size: var(--font-size-quick-icon-rewatching);

  & :global(.icon) {
    inset-inline-start: var(--quick-icon-rewatching-shift);
  }
}
.watch-progress {
  display: flex;
  block-size: var(--watch-progress-height);
  margin-block-start: var(--watch-progress-gap);
  overflow: hidden;
  border-radius: var(--radius-watch-progress);
  background: var(--color-watch-progress-track);
  & span {
    flex: 1;
  }
  & .done {
    background: var(--brand-tertiary);
  }
}

/* The date one click adds with reads as a note under the action. */
.one-click-tip :global(.detail) {
  font-style: italic;
}
</style>
