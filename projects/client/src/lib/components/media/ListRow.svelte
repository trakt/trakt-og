<!--
  A list row in the comments' style, with no box: a fan of the list's first five posters (empty slots filled in, so
  every row lines up), then the list name with its tags across from it (the comment tags), the owner with their VIP
  label, and the description, three lines at most. A footer level with the fan's foot closes it,
  like a comment's stats bar: the Like button ("123 likes") and the items and comments as buttons, then the viewer's
  tools. The watchlist and favorites wear a quiet tag of their own, and an owner the viewer follows a Friend or
  Following tag. Hovering the row washes it, edge to edge, and turns the name red; hovering the fan opens up the
  poster under the pointer, with its title as a tooltip (a season's or episode's show over its bold number and title).
  A list that only gave its art has its first items looked up, in one request, on the first hover. While
  `postersLoading`, its slots shimmer instead of reading as an empty list. It sizes itself to where it sits: a smaller
  fan in a tablet column, the posters whole across the top in a narrow one.
-->
<script lang="ts">
import ListCount from '#lib/components/lists/ListCount.svelte';
import ListLikeButton from '#lib/components/lists/ListLikeButton.svelte';
import ListTag from '#lib/components/lists/ListTag.svelte';
import type { Snippet } from 'svelte';
import CommentTag from '#lib/components/comments/CommentTag.svelte';
import { memberRelation } from '#lib/components/comments/memberRelation.ts';
import { overlay } from '#lib/overlay/overlay.ts';
import CommentText from '#lib/components/comments/CommentText.svelte';
import { parseComment } from '#lib/components/comments/text/parseComment.ts';
import VipLabel from '#lib/components/labels/VipLabel.svelte';
import ShareButton from '#lib/components/share/ShareButton.svelte';
import PinListButton from '#lib/components/lists/PinListButton.svelte';
import Shimmer from '#lib/components/loading/Shimmer.svelte';
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import { rawApiFetch } from '#lib/api/rawApiFetch.ts';
import { type ListPosterTip, listPosterTips } from '#lib/lists/listPosterTips.ts';
import Icon from '#lib/icons/Icon.svelte';
import userXmark from '#lib/icons/regular/user-xmark.svg?raw';
import barsProgress from '#lib/icons/regular/bars-progress.svg?raw';
import { stripStatIcons } from '#lib/components/summary/stripStatIcons.ts';
import ManageConfirm from '#lib/components/comments/ManageConfirm.svelte';
import deleteIcon from '#lib/icons/regular/trash-xmark.svg?raw';
import postersIcon from '#lib/icons/regular/rectangle-vertical-history.svg?raw';
import listIcon from '#lib/icons/regular/list.svg?raw';
import pencil from '#lib/icons/regular/pen.svg?raw';
import heart from '#lib/icons/solid/heart.svg?raw';
import bookmark from '#lib/icons/solid/bookmark.svg?raw';
import voteYes from '#lib/icons/regular/thumbs-up.svg?raw';
import filtersIcon from '#lib/icons/regular/filters.svg?raw';
import ogLogo from '#lib/assets/trakt-logo-red.png';
import type { VipBadge } from '#lib/users/VipBadge.ts';
import type { ListKind } from '#lib/lists/toListRow.ts';
import CollaboratorsChip from '#lib/components/lists/CollaboratorsChip.svelte';
import type { Collaborator } from '#lib/users/lists/Collaborator.ts';
import type { ListRowActions } from './ListRowActions.ts';
import RankPill from './RankPill.svelte';
import { externalLink } from '#lib/externalLink.ts';

type Owner = { name: string; href: string; avatar?: string; vip?: VipBadge | null };

type Poster = { title?: string; image?: string };

interface Props {
  /** The watchlist and favorites wear a quiet tag of their own, set apart from the user's own lists. */
  kind?: ListKind;
  href: string;
  name: string;
  owner: Owner;
  /**
   * The list's first items, in list order. Only five show. The title is the poster's tooltip; left out, the list's
   * first items are looked up (by `id`) the first time a poster's hovered.
   */
  posters: readonly Poster[];
  /** The list's Trakt id, to look up its posters' titles when it only gave their art. */
  id?: number;
  /** The posters are still loading, so the slots shimmer. */
  postersLoading?: boolean;
  /** Left out while unknown: a smart list's count comes with its posters. */
  itemCount?: number;
  /** Left out for the watchlist and favorites, which can't be liked. */
  likeCount?: number;
  likeTarget?: { readonly id: number; readonly ownerSlug?: string; readonly viewer: string | null };
  /** Left out when comments are off. */
  commentCount?: number;
  /** Status chips across from the name, after the collaborators: "Private", "Official List", "Following", "Smart". */
  pills?: readonly string[];
  /** The blue "Link" chip, on a list shared by link. */
  shareLink?: boolean;
  /** Approved collaborators: the orange "N collaborators" chip, which opens the collaborators panel. */
  collaborators?: readonly Collaborator[];
  /** Markdown, like a comment. */
  description?: string;
  /** The viewer's own list, away from their own lists page: a "Me" chip leads. */
  mine?: boolean;
  /** Position on a ranked page, in the glass rank pill over the fan's top edge. */
  rank?: number;
  /** The viewer's icons. Left out, the row shows only the counts. */
  actions?: ListRowActions;
  /** Reorder controls over the poster fan, including its editable rank. */
  reorderControls?: Snippet;
}

const {
  kind = 'personal',
  href,
  name,
  owner,
  posters,
  id,
  postersLoading = false,
  itemCount,
  likeCount,
  likeTarget,
  commentCount,
  pills = [],
  shareLink = false,
  collaborators = [],
  description,
  mine = false,
  rank,
  actions,
  reorderControls,
}: Props = $props();

const FAN_SIZE = 5;
const BUILT_IN = { watchlist: { text: 'Watchlist', svg: bookmark }, favorites: { text: 'Favorites', svg: heart } };
const builtIn = $derived(kind === 'watchlist' || kind === 'favorites' ? BUILT_IN[kind] : undefined);
// Friend or Following, from the viewer's network, as on comments; never on the viewer's own lists.
const relation = $derived(
  mine || kind === 'official' ? undefined : memberRelation(overlay.slices().network, owner.href.split('/users/')[1]),
);

// An empty list shows one striped panel; any other fills its missing slots, so every fan has the same width.
// Official lists are Trakt's own, so their owner wears the site's logo.
const avatar = $derived(kind === 'official' ? ogLogo : owner.avatar);
const slots = $derived(itemCount === 0 ? [] : Array.from({ length: FAN_SIZE }, (_, i) => posters.at(i)));
const blocks = $derived(parseComment(description?.trim() ?? ''));

// A list's own rows only come with art, so its posters' titles are looked up the first time one's hovered; until then
// their tooltips shimmer, and one closes if there's no title to find. The watchlist and favorites bring their titles.
const untitled = $derived(id !== undefined && posters.slice(0, FAN_SIZE).some((poster) => poster.image && !poster.title));
let tips = $state<readonly (ListPosterTip | undefined)[]>();
const lookUp = () => {
  if (!untitled || id === undefined || tips) return;
  const images = posters.slice(0, FAN_SIZE).map((poster) => poster.image);
  void listPosterTips({ id, images }, (path) => rawApiFetch({ path })).then((found) => (tips = found));
};
/** A poster's tooltip: its title or show part, `null` while it's looked up, or nothing to show. */
const posterTip = (poster: Poster | undefined, i: number): ListPosterTip | null | undefined => {
  if (poster?.title) return poster.title;
  if (!untitled || !poster?.image) return undefined;
  return tips ? tips[i] : null;
};
</script>

<!-- Hrefs come in as props pointing at OG routes og hasn't built yet, and resolve() only takes routes that exist. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#snippet action(label: string, svg: string, kind: string, target: { onclick?: () => void })}
  <Tooltip text={label}>
    {#snippet trigger(tooltip)}
      <button
        type="button"
        class={['action', kind]}
        aria-label={label}
        aria-disabled={target.onclick ? undefined : 'true'}
        onclick={() => target.onclick?.()}
        {...tooltip}
      >
        <Icon {svg} />
      </button>
    {/snippet}
  </Tooltip>
{/snippet}

<article class="list-row">
  <div class="card">
    <div class="fan-frame">
      {#if rank !== undefined && !reorderControls}<span class="rank-anchor"><RankPill {rank} /></span>{/if}
      <!-- The list name link is the one in the tab order; this is the same link for the mouse. -->
      <a class={['fan', { empty: slots.length === 0 }]} {href} tabindex="-1" aria-hidden="true">
        {#each slots as poster, i (i)}
          {@const tip = posterTip(poster, i)}
          {#snippet tipBody()}
            {#if tip === null}
              <Shimmer inline="var(--list-row-tip-shimmer-width)" block="1em" />
            {:else if typeof tip === 'object'}
              <span class="tip-show">{tip.show}</span>
              <span>{#if tip.number}<b class="tip-number">{tip.number}</b>{#if tip.title}&nbsp;{/if}{/if}{tip.title}</span>
            {/if}
          {/snippet}
          <Tooltip content={typeof tip === 'string' ? tip : tip === undefined ? undefined : tipBody}>
            {#snippet trigger(tooltip)}
              <span class="slot" {...tooltip} onpointerenter={lookUp}>
                {#if poster?.image}
                  <img class="poster" src={poster.image} alt="" loading="lazy" decoding="async" />
                {:else if postersLoading}
                  <span class="poster loading"><Shimmer inline="100%" block="100%" /></span>
                {:else}
                  <span class={['poster', 'placeholder', { empty: !poster }]}></span>
                {/if}
              </span>
            {/snippet}
          </Tooltip>
        {/each}
      </a>
      {#if itemCount === 0}<span class="no-items"><Icon svg={listIcon} />No items yet</span>{/if}
      {#if reorderControls}{@render reorderControls()}{/if}
    </div>
    <div class="body">
      <div class="head">
        <a class="name-link" {href}><h3>{name}</h3></a>
        {#if relation || builtIn || mine || pills.length > 0 || shareLink || collaborators.length > 0}
          <span class="chips">
            {#if relation}<ListTag {relation} />{/if}
            {#if builtIn}<CommentTag svg={builtIn.svg} tint>{builtIn.text}</CommentTag>{/if}
            {#if mine}<ListTag tag="Me" />{/if}
            {#if collaborators.length > 0}
              <CollaboratorsChip {collaborators} list={{ name, poster: posters.at(0)?.image }} {owner} />
            {/if}
            {#each pills as pill (pill)}<ListTag tag={pill} />{/each}
            {#if shareLink}<ListTag tag="Link" />{/if}
          </span>
        {/if}
      </div>
      <p class="by">
        <a class="owner" href={owner.href}>
          <span class="avatar">{#if avatar}<img src={avatar} alt="" />{/if}</span>{owner.name}
        </a>
        {#if owner.vip}<VipLabel badge={owner.vip} pill />{/if}
      </p>
      {#if blocks.length > 0}
        <div class="overview"><div class="clamp"><CommentText {blocks} /></div></div>
      {/if}
      <footer class="foot">
        <div class="counts">
          {#if itemCount !== undefined}<ListCount svg={postersIcon} value={itemCount} word="item" {href} />{/if}
          {#if actions?.chart}<ListCount svg={filtersIcon} iconColor="var(--color-list-open-chart)"
              label={actions.chart.label} href={actions.chart.href} />{/if}
          {#if likeCount !== undefined}
            {#if likeTarget}<ListLikeButton {...likeTarget} count={likeCount} button />
            {:else}<ListCount svg={voteYes} value={likeCount} word="like" />{/if}
          {/if}
          {#if commentCount !== undefined}<ListCount svg={stripStatIcons.comments} iconColor="var(--color-stat-comments)" value={commentCount} word="comment" href="{href}/comments" />{/if}
        </div>
        {#if actions}
          <div class="tools">
            {#if actions.edit}{@render action('Edit', pencil, 'edit', actions.edit)}{/if}
            {#if actions.delete?.onclick}<span class="delete" style:--confirm-icon-size="var(--font-size-list-row-action)"><ManageConfirm name="delete" svg={deleteIcon} label="Delete" yes="Yes, delete it!" warning={actions.delete.warning} disabled={actions.delete.busy} onconfirm={actions.delete.onclick}>{actions.delete.question ?? 'Delete this list?'}</ManageConfirm></span>{:else if actions.delete}{@render action('Delete', deleteIcon, 'delete', actions.delete)}{/if}
            {#if actions.leave}{@render action('Stop collaborating on this list', userXmark, 'leave', actions.leave)}{/if}
            {#if actions.shareUrl}<span class="share"><ShareButton url={actions.shareUrl} title={name} large={false}
              tracking={{ source: 'user-list' }} /></span>{/if}
            {#if actions.pin}<span class="pin-slot"><PinListButton viewer={actions.pin.viewer} pin={actions.pin.list} /></span>{/if}
            {#if actions.progressHref}
              <Tooltip text="View watched progress">
                {#snippet trigger(tooltip)}
                  <a class="action progress" href={actions.progressHref} {...externalLink(actions.progressHref)} aria-label="View watched progress" {...tooltip}>
                    <Icon svg={barsProgress} />
                  </a>
                {/snippet}
              </Tooltip>
            {/if}
          </div>
        {/if}
      </footer>
    </div>
  </div>
</article>

<style>
/* A season's or episode's poster tooltip, as a poster card's: its show on a line of its own over the number and title. */
.tip-show {
  display: block;
}

.tip-number {
  font-weight: var(--font-weight-headings-heavy);
}

.list-row {
  container-type: inline-size;
  padding-block-start: var(--list-card-spacing);
}

.card {
  --poster-width: var(--list-card-poster-width);
  --poster-height: var(--list-card-poster-height);
  --sliver: var(--list-card-sliver);
  display: grid;
  grid-template-columns: calc(var(--poster-width) + (var(--sliver) * 4)) minmax(0, 1fr);
  position: relative;
  isolation: isolate;
  column-gap: var(--list-card-gap);
  row-gap: var(--list-card-row-gap);
  /* Its own text color, so the row reads on a dark frame too (the search Lists tab). */
  color: var(--color-text);

  /*
    The hover wash: one layer behind the whole row, reaching a little past it, so the fan and the text share a single
    fill with no seam between them.
  */
  &::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--list-card-wash-bleed));
    z-index: -1;
    border-radius: var(--radius-list-card);
    background-color: var(--color-list-card-wash);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--transition-list-card);
  }

  &:is(:hover, :focus-within)::before {
    opacity: 1;
  }
}

/* The reorder controls cover it, so a click while reordering doesn't open the list. */
.fan-frame {
  --rank-anchor-width: var(--poster-width);
  position: relative;
  align-self: start;
}

.fan {
  display: flex;
  block-size: var(--poster-height);
  overflow: hidden;
  border-radius: var(--radius-list-card-fan);
  background-color: var(--color-list-card-placeholder);
}

.slot {
  position: relative;
  flex: none;
  inline-size: var(--sliver);
  overflow: hidden;
  transition: inline-size var(--transition-list-card-fan);

  &:not(:first-child) {
    box-shadow: var(--shadow-list-card-sliver);
  }

  &:first-child {
    inline-size: var(--poster-width);
  }
}

@container (width >= 520px) {
  .fan:hover .slot {
    inline-size: var(--sliver);

    &:hover {
      inline-size: var(--poster-width);
    }
  }
}

.poster {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  display: block;
  inline-size: var(--poster-width);
  block-size: var(--poster-height);
  background-color: var(--color-card-bg);
  object-fit: cover;
}

.placeholder {
  background-image: var(--image-placeholder-poster);
  background-size: cover;
}

/* A poster still loading: the shimmer fills its slot on the fan's own ground, square to the slivers. */
.poster.loading {
  display: flex;
  background: none;

  & :global(.shimmer) {
    border-radius: 0;
  }
}

/* Past the list's end, or the whole fan of an empty list: striped. */
.placeholder.empty,
.fan.empty {
  background:
    repeating-linear-gradient(135deg, var(--color-list-card-placeholder-line) 0 6px, transparent 6px 12px),
    var(--color-list-card-placeholder);
}

/* The rank pill, and the reorder controls' editable one, centre over the first, whole poster. */
.rank-anchor {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  inline-size: var(--rank-anchor-width);
}

.no-items {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--list-card-body-gap);
  color: var(--color-stat-noun);
  font-family: var(--font-headings);
  font-size: var(--font-size-list-card-empty);
  font-weight: var(--font-weight-headings);
  pointer-events: none;

  & :global(svg) {
    font-size: var(--font-size-list-card-empty-icon);
  }
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--list-card-body-gap);
  min-inline-size: 0;
}

/* The name on the left, its chips across from it on the right. */
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--list-card-body-gap) var(--list-card-foot-gap);
}

.name-link {
  min-inline-size: 0;
  color: var(--color-text);

  /* No box to light up: hovering the row turns the name red. */
  &:is(:hover, :focus-visible),
  .card:hover & {
    color: var(--color-link);
  }
}

h3 {
  margin: 0;
  font-weight: var(--font-weight-headings);
  font-size: var(--font-size-h4);
  text-wrap: balance;
}

.chips {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--comment-tags-gap);
  margin-inline-start: auto;
}

/* A status chip, drawn as a comment tag. */
.chip {
  --tone: var(--color-list-chip-following);
  display: inline-flex;
  align-items: center;
  gap: var(--list-card-chip-gap);
  block-size: var(--comment-chip-height);
  padding-inline: var(--comment-chip-padding);
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--tone) var(--list-card-chip-line), transparent);
  border-radius: var(--radius-list-card-chip);
  background-color: color-mix(in srgb, var(--tone) var(--list-card-chip-tint), transparent);
  color: color-mix(in srgb, var(--tone), var(--color-list-card-chip-lift) var(--list-card-chip-lift));
  font-family: var(--font-headings);
  font-size: var(--font-size-comment-tag);
  font-weight: var(--font-weight-headings);
  white-space: nowrap;
}

/* The VIP label brings its own space after the name. */
.by {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  row-gap: var(--list-card-body-gap);
  margin: 0;
  color: var(--color-stat-noun);
  font-family: var(--font-headings);
  font-size: var(--font-size-list-row-meta);
}

.owner {
  display: inline-flex;
  align-items: center;
  gap: var(--space-stat);
  color: var(--color-text);
  font-weight: var(--font-weight-headings);

  &:is(:hover, :focus-visible) {
    color: var(--color-link);
  }
}

.avatar {
  flex: none;
  inline-size: var(--list-card-avatar-size);
  block-size: var(--list-card-avatar-size);
  overflow: hidden;
  border-radius: 50%;
  background-color: var(--color-avatar-border);

  & img {
    display: block;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
}

/* The description, three lines at most. */
.overview {
  max-inline-size: 80ch;
  margin-block-start: var(--list-card-bubble-gap);
  color: var(--color-list-card-description);
  overflow-wrap: break-word;
}

.clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--list-card-description-lines);
  line-clamp: var(--list-card-description-lines);

  /* One run of text, so the clamp counts every line. */
  & :global(p) {
    margin: 0;
  }
}

.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--list-card-foot-gap) var(--space-stats);
  margin-block-start: auto;
  padding-block-start: var(--list-card-foot-gap);
  font-family: var(--font-headings);
  font-size: var(--font-size-list-row-meta);
  white-space: nowrap;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--list-counts-gap);
}

.tools {
  display: flex;
  align-items: center;
  gap: var(--space-stat);
}

/* Each tool in a rounded box that fills on hover, like a comment's or a note's. */
.action,
.delete :global(.confirm > button),
.share :global(button),
.pin-slot :global(button) {
  display: inline-grid;
  place-items: center;
  inline-size: var(--comment-tool-size);
  block-size: var(--comment-tool-size);
  min-block-size: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-comment-tool);
  background: none;
  color: inherit;
  font-size: var(--font-size-list-row-action);
  line-height: 1;
  transition: opacity var(--transition-list-card), background-color var(--transition-comment-quiet);

  &:hover:not([aria-disabled='true']) {
    background-color: var(--color-comment-chip);
  }

  &[aria-disabled='true'] {
    cursor: default;
  }
}

.action {
  color: var(--color-stat-noun);
}

.edit {
  color: var(--color-list-edit);
}

.delete,
.leave {
  color: var(--color-list-delete);
}

.leave {
  font-size: var(--font-size-list-row-leave);
}

.progress {
  color: var(--color-list-progress);

  &:is(:hover, :focus-visible) {
    color: var(--color-list-progress);
  }
}

.share {
  color: var(--color-action-share);
  font-size: var(--font-size-list-row-action);
}

/* PinListButton: an orange outline tack, filled orange once pinned, as Like fills blue. */
.pin-slot {
  display: inline-flex;
  color: var(--color-list-pin);

  /* Past the boxes' hover, which nests under their selector list and so takes its most specific member's weight. */
  & :global(button.active),
  & :global(button.active:hover:not([aria-disabled='true'])) {
    background-color: var(--color-list-pin-on);
    color: var(--color-text-inverse);
  }
}

/* A tablet column: a smaller fan, and only the numbers. */
@container (width < 760px) {
  .card {
    --poster-width: var(--list-card-poster-width-tablet);
    --poster-height: var(--list-card-poster-height-tablet);
    --sliver: var(--list-card-sliver-tablet);
    column-gap: var(--list-card-gap-tablet);
  }

  .counts :global(.count-text) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}

/* A narrow column: the posters whole, side by side across the top, and the text under them. */
@container (width < 520px) {
  .card {
    grid-template-columns: minmax(0, 1fr);
  }

  .overview {
    flex: none;
  }

  .fan {
    gap: var(--list-card-poster-gap-narrow);
    block-size: auto;
    overflow: visible;
    background: none;

    &.empty {
      block-size: var(--poster-height);
    }
  }

  .slot,
  .slot:first-child {
    flex: 1;
    inline-size: auto;
    border-radius: var(--radius-list-card-poster-narrow);
    box-shadow: none;
  }

  .poster {
    position: relative;
    inline-size: 100%;
    block-size: auto;
    aspect-ratio: var(--ratio-poster);
  }

  .fan-frame {
    --rank-anchor-width: calc((100% - 4 * var(--list-card-poster-gap-narrow)) / 5);
  }
}

@media (prefers-reduced-motion: reduce) {
  .card::before,
  .slot,
  .action {
    transition: none;
  }
}
</style>
