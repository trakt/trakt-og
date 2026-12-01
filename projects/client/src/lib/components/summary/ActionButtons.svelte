<!--
  The button stack to the right of a summary's overview: check in (a show's to its next episode, and while you're
  watching this item, or one of this show's episodes, `SummaryWatching` in its place), history, library, watchlist, favorites, comment,
  each a `SummaryAction`. History, library, lists and favorites use shared optimistic controls; the rest stay idle.
  Removing a favorite asks first (`SummaryFavorite`).
  The phone Watch Now button sits above them (`WatchNow` with `phone`).
-->
<script lang="ts">
import { page } from '$app/state';
import { authStep } from '#lib/auth/authStep.svelte.ts';
import { signInHref } from '#lib/auth/signInHref.ts';
import { checkin as checkinModal } from '#lib/components/checkin/checkin.svelte.ts';
import type { CheckinTarget } from '#lib/components/checkin/CheckinTarget.ts';
import { newComment } from '#lib/components/comments/newComment.svelte.ts';
import SummaryFavorite from '#lib/components/favorites/SummaryFavorite.svelte';
import type { FavoriteTarget } from '#lib/favorites/FavoriteTarget.ts';
import MediaCollection from '#lib/components/collection/MediaCollection.svelte';
import { LIBRARY_ADDING } from '#lib/components/collection/libraryAdding.ts';
import MediaWatch from '#lib/components/history/MediaWatch.svelte';
import type { WatchTarget } from '#lib/components/history/WatchTarget.ts';
import MediaList from '#lib/components/lists/MediaList.svelte';
import type { ListTarget } from '#lib/components/lists/ListTarget.ts';
import { QUICK_ADD } from '#lib/settings/quickAdd.ts';
import SummaryAction from '#lib/components/summary/SummaryAction.svelte';
import SummaryActionTile from '#lib/components/summary/SummaryActionTile.svelte';
import SummaryWatching from '#lib/components/summary/SummaryWatching.svelte';
import { isWatchingHere } from '#lib/components/summary/isWatchingHere.ts';
import { viewerWatching } from '#lib/users/viewerWatching.svelte.ts';
import circlePlus from '#lib/icons/solid/circle-plus.svg?raw';
import star from '#lib/icons/solid/star.svg?raw';
import check from '#lib/icons/trakt/check-thick.svg?raw';
import collection from '#lib/icons/trakt/collection-thick.svg?raw';
import comment from '#lib/icons/solid/comment.svg?raw';
import list from '#lib/icons/solid/list.svg?raw';
import trakt from '#lib/icons/trakt/trakt-v2.svg?raw';

interface Props {
  /** Movies and episodes. A show passes its next episode to watch. */
  checkin?: Pick<CheckinTarget, 'type' | 'id'>;
  /** A show's pages: its id, so watching any of its episodes takes Check In's place. */
  show?: number;
  /** Movies and shows. */
  favorites?: boolean;
  favoriteTarget?: FavoriteTarget;
  comment?: boolean;
  /** Off on person pages, which had progress buttons in their place. */
  history?: boolean;
  historyTarget?: WatchTarget;
  library?: boolean;
  /** Read-only progress on person credits, counting complete items out of the `total` the filters leave. */
  progress?: { watched: number; collected: number; total: number };
  /** Off on person pages: people can't be added to lists. */
  list?: boolean;
  listTarget?: ListTarget;
}

const {
  checkin,
  show,
  favorites = false,
  favoriteTarget,
  comment: commentable = true,
  history = true,
  historyTarget,
  library = true,
  progress,
  list: listable = true,
  listTarget,
}: Props = $props();

let opening = $state(false);
async function openCheckin(item: Pick<CheckinTarget, 'type' | 'id'>) {
  if (opening) return;
  opening = true;
  await checkinModal.open(item).finally(() => (opening = false));
}

// What you're watching, when it's this page's: it stands in for Check In, which can't start another.
const watching = $derived.by(() => {
  const current = viewerWatching.current;
  return current && isWatchingHere({ watching: current, item: checkin, show }) ? current : null;
});

// Logged out, "Add comment" signs in and comes back. Banned from commenting, it's gone (the page has no form).
const signIn = $derived(signInHref(page.url));

const buttons = $derived(
  [
    (checkin !== undefined || watching !== null) && { kind: 'checkin', icon: trakt, label: 'Check In', color: 'var(--brand-primary)' },
    history &&
    {
      kind: 'watch',
      icon: check,
      label: 'Add to history',
      color: 'var(--brand-tertiary)',
      side: 'Pick a watched date',
    },
    library &&
    {
      kind: 'collect',
      icon: collection,
      label: 'Add to library',
      color: 'var(--brand-quaternary)',
      side: 'Pick a library date',
    },
    listable &&
    {
      kind: 'list',
      icon: list,
      label: QUICK_ADD ? 'Add to watchlist' : 'Add to list',
      color: 'var(--brand-secondary)',
      side: 'Pick a list',
    },
    favorites && { kind: 'favorites', icon: star, label: 'Add to favorites', color: 'var(--brand-seventh)' },
    commentable && { kind: 'comment', icon: comment, label: 'Add comment', color: 'var(--brand-sixth)' },
  ].filter((button) => button !== false),
);
const percentOf = (count: number) => `${progress?.total ? Math.trunc(count / progress.total * 100) : 0}%`;
</script>

<!-- Cancelling a check-in from the watching button puts focus back on the first button here (Check In). -->
<div class="action-buttons" data-refocus>
  {#if progress}
    {#each [['watch', check, progress.watched, 'watched', 'var(--brand-tertiary)'], ['collect', collection, progress.collected, 'in library', 'var(--brand-quaternary)']] as const as [kind, icon, count, label, color] (kind)}
      <div>
        <SummaryAction readonly {color} {icon} iconShift={kind === 'watch' ? 'var(--quick-icon-trakt-shift)' : undefined} percent={percentOf(count)} text={label} selected={count > 0}
          detail="{count} / {progress.total} {progress.total === 1 ? 'item' : 'items'}" />
        {#if count > 0}<span class="progress" aria-hidden="true" style:--action-color={color}><span
          style:inline-size={percentOf(count)}></span></span>{/if}
      </div>
    {/each}
  {/if}
  {#each buttons as { kind, icon, label, color, side } (kind)}
    {#if kind === 'watch' && historyTarget}
      <div class="stacked"><MediaWatch target={historyTarget} variant="summary" /></div>
    {:else if kind === 'collect' && historyTarget}
      <div class="stacked"><MediaCollection target={historyTarget} variant="summary" /></div>
    {:else if kind === 'list' && listTarget}
      <MediaList target={listTarget} variant="summary" />
    {:else if kind === 'favorites' && favoriteTarget}
      <SummaryFavorite target={favoriteTarget} {color} {icon} {label} />
    {:else if kind === 'checkin'}
      {#snippet checkinButton()}
        {#if checkin}
          <SummaryAction {color} {icon} iconShift="var(--quick-icon-trakt-shift)" text={label} selected busy={opening ? 'Opening check in' : undefined}
            aria-haspopup="dialog" aria-busy={opening} onclick={() => openCheckin(checkin)} />
        {/if}
      {/snippet}
      {#if watching}
        <SummaryWatching {watching} episodeLine={show !== undefined} ended={checkinButton} />
      {:else}
        {@render checkinButton()}
      {/if}
    {:else if kind === 'comment'}
      {#if !page.data.settings}
        <SummaryAction {color} {icon} text={label} href={signIn} onclick={authStep.signIn('gate')} />
      {:else if page.data.settings.permissions?.commenting}
        <SummaryAction {color} {icon} text={label} aria-controls="new-comment" aria-expanded={newComment.visible}
          onclick={(event) => newComment.open(event.currentTarget)} />
      {/if}
    {:else if kind !== 'collect' || LIBRARY_ADDING}
      <SummaryAction {color} {icon} text={label} aria-disabled="true">
        {#snippet tiles()}{#if side}<SummaryActionTile icon={circlePlus} label={side} aria-disabled="true" />{/if}{/snippet}
      </SummaryAction>
    {/if}
  {/each}
</div>

<style>
.action-buttons {
  display: flex;
  flex-direction: column;
  gap: var(--summary-action-stack-gap);
}

/* The show summary's bar under its watched and library buttons, filled to the button's percent. */
.progress {
  display: block;
  block-size: var(--watch-progress-height);
  margin-block-start: var(--watch-progress-gap);
  overflow: hidden;
  border-radius: var(--radius-watch-progress);
  background: var(--color-watch-progress-track);

  & span {
    display: block;
    block-size: 100%;
    background: var(--action-color);
  }
}

/* A control that hides itself (the library, with adding off) takes no gap. */
.stacked:not(:has(*)) {
  display: none;
}
</style>
