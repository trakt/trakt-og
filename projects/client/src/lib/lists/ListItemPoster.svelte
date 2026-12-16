<!--
  One list item as a poster card: the poster, the
  quick icons, the title and OG's two sort-dependent lines (Clean Up's reasons in a box instead), and the owner's notes
  over the poster. With `oneditnotes`, a
  poster without notes shows an Add Note pill on hover, and open notes bring a note bar with edit and delete
  (`ondeletenotes`). The list page and the dashboard's Watchlist panel both render
  these.
-->
<script lang="ts">
import { matchesListFade } from '#lib/lists/matchesListFade.ts';
import NotesPill from '#lib/components/lists/NotesPill.svelte';
import ReadNotes from '#lib/components/lists/ReadNotes.svelte';
import PosterCard from '#lib/components/media/PosterCard.svelte';
import { quickIconFill } from '#lib/components/media/quickIconFill.ts';
import plus from '#lib/icons/solid/plus.svg?raw';
import { overlay } from '#lib/overlay/overlay.ts';
import type { DatePreferences } from '#lib/settings/DatePreferences.ts';
import type { Snippet } from 'svelte';
import type { ListItemCard } from './toListItemCard.ts';
import RatingLine from '#lib/components/rating/RatingLine.svelte';
import ExternalSortLine from './ExternalSortLine.svelte';
import { isExternalSort } from './externalSortLine.ts';
import type { ExternalRatingsTarget } from './fetchExternalRatings.ts';
import { listItemSorts } from './listItemSorts.ts';
import { linesBeforeRating, viewerSortLine, withViewerLine } from './viewerSort.ts';

interface Props {
  item: ListItemCard;
  /** The list's sort. One about the viewer (watched, collected, plays, their rating) writes its line from their data. */
  sortBy?: string;
  /** Shown when the list displays its numbers. */
  rank?: number;
  /** Page-local eye-menu fade choices; dashboard cards default to none. */
  fade?: readonly string[];
  datePreferences: DatePreferences;
  /** The card leaves with the removal transition. */
  removing?: () => boolean;
  /** Manage mode's controls over the poster, in place of Read Notes. */
  edit?: Snippet<[ListItemCard]>;
  /** Someone who can edit the list: a poster without notes offers to add some, and open notes to edit them. */
  oneditnotes?: (item: ListItemCard) => void;
  /** With `oneditnotes`: the note bar's delete, after it asks. */
  ondeletenotes?: (item: ListItemCard) => void;
  /** PosterCard's `framed`: rounded, with the quick icons on their own panel. On unless set to false. */
  framed?: boolean;
}

const { item, sortBy, rank, datePreferences, removing, edit, oneditnotes, ondeletenotes, fade = [], framed = true }: Props =
  $props();
const state = $derived(item.type === 'person' ? undefined : overlay.state(item.type, item.id, item.seasonOf));
const fill = $derived(quickIconFill({
  state: state ?? {},
  airedEpisodes: item.airedEpisodes,
  runtime: item.runtime,
  datePreferences,
}));
const viewerLine = $derived(sortBy && state ? viewerSortLine(sortBy, state, datePreferences) : undefined);
const reasons = $derived(sortBy === 'cleanup' ? (item.cleanupReasons ?? []) : undefined);
const myRating = $derived(sortBy === 'my_rating' ? (state?.rating ?? undefined) : undefined);
// A site sort's line, for the types the sort applies to: no season or person has other sites' ratings.
const siteTarget = $derived.by((): ExternalRatingsTarget | undefined => {
  if (!sortBy || !isExternalSort(sortBy)) return undefined;
  if (!listItemSorts.find(({ by }) => by === sortBy)?.types?.includes(item.type)) return undefined;
  if (item.type === 'episode') return { type: 'episode', id: item.id, seasonOf: item.seasonOf };
  return item.type === 'movie' || item.type === 'show' ? { type: item.type, id: item.id } : undefined;
});
</script>

<PosterCard
  {framed}
  href={item.href}
  title={item.title}
  number={item.number}
  showTitle={item.showTitle}
  image={item.image}
  episodeBadge={item.episodeBadge}
  subtitles={myRating || siteTarget || reasons ? linesBeforeRating(item) : viewerLine ? withViewerLine(item, viewerLine) : item.lines}
  faded={fade.some((option) =>
    matchesListFade({ option, notes: item.notes, release: item.release, now: new Date(), state: state ?? {}, fill }),
  )}
  userRating={state?.rating}
  {rank}
  {removing}
  icons={item.type === 'person'
    ? undefined
    : {
      fill,
      rating: item.rating,
      ratingTarget: { type: item.type, id: item.id, title: item.title },
      watchTarget: { type: item.type, id: item.id, title: item.title, airedEpisodes: item.airedEpisodes,
        runtime: item.runtime, season: item.seasonOf },
      released: item.released,
      watchNow: 'play',
      listLabel: item.type === 'movie' || item.type === 'show' ? 'Add to watchlist' : 'Add to list',
    }}
>
  {#snippet posterOverlay()}
    {#if edit}{@render edit(item)}{:else if item.notes}<ReadNotes notes={item.notes} onedit={oneditnotes && (() => oneditnotes(item))}
      ondelete={ondeletenotes && (() => ondeletenotes(item))} />{:else if oneditnotes}<div
        class="add-notes"
      ><NotesPill add svg={plus} label="Add Note" aria-label="Add Note to {item.title}" onclick={() => oneditnotes(item)} /></div>{/if}
  {/snippet}
  {#if myRating}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the card's own resolved link, as its title's -->
    <a class="rating-link" href={item.href}><RatingLine rating={myRating} /></a>
  {:else if siteTarget && sortBy}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the card's own resolved link, as its title's -->
    <a class="rating-link" href={item.href}><ExternalSortLine target={siteTarget} {sortBy} /></a>
  {:else if reasons?.length}
    <ul class="reasons">{#each reasons as reason (reason)}<li>{reason}</li>{/each}</ul>
  {/if}
</PosterCard>

<style>
.reasons {
  display: grid;
  gap: var(--list-reasons-gap);
  inline-size: fit-content;
  max-inline-size: 100%;
  margin: var(--space-card-subtitle) auto 0;
  padding: var(--list-reasons-padding);
  border: 1px solid var(--color-list-reasons-border);
  border-radius: var(--radius-list-reasons);
  background-color: var(--color-list-reasons-bg);
  color: var(--color-list-reasons-text);
  font-family: var(--font-headings);
  font-size: var(--font-size-card-subtitle);
  line-height: var(--line-height-card-subtitle);
  list-style: none;

  & li {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.rating-link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.rating-link:is(:hover, :focus-visible) {
  text-decoration: underline;
}

/* Shows while the poster is hovered or the pill has keyboard focus; touch screens add notes in manage mode. */
.add-notes {
  position: absolute;
  inset: 0;
  z-index: 10;
  pointer-events: none;

  & :global(.notes-pill) {
    opacity: 0;
    pointer-events: none;
  }

  & :global(.notes-pill:focus-visible) {
    opacity: 1;
  }
}

@media (hover: hover) {
  :global(:hover) > .add-notes :global(.notes-pill) {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
