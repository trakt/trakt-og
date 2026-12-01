<!--
  One day of plays under OG's divider (`users.js:680-730`): a faint clock watermark, the weekday in bold and the date,
  with the day's runtime on the right in a list header's stat look. The heading is a button that collapses or expands
  the day's cards. With the dividers toggled off, pages skip this and lay every card out in one grid.
  A list's sort dividers use it too: `name` sets the group's name with its own bold parts, `mark` swaps the clock for
  the sort's icon, `markText` for the group's letter, and `heart` puts a heart in the rating's color in the margin
  instead, an outline for Unrated (`null`).
    <DayGroup weekday="Tuesday" date="September 29, 2026" runtime="2h 19m">...cards...</DayGroup>
    <DayGroup name={[{ text: 'November ' }, { text: '2026', bold: true }]} mark={calendarPlus}>...cards...</DayGroup>
-->
<script lang="ts">
import HeadingMark from '#lib/components/heading/HeadingMark.svelte';
import Icon from '#lib/icons/Icon.svelte';
import clock from '#lib/icons/regular/clock.svg?raw';
import heartOutline from '#lib/icons/regular/heart.svg?raw';
import heartSolid from '#lib/icons/solid/heart.svg?raw';
import type { Snippet } from 'svelte';

interface Props {
  /** The bold part of the name. */
  weekday?: string;
  date?: string;
  /** The name in pieces, some bold, in place of `weekday` and `date`. */
  name?: readonly { readonly text: string; readonly bold?: boolean }[];
  runtime?: string;
  mark?: string;
  markText?: string;
  heart?: number | null;
  children: Snippet;
}

const { weekday, date, name, runtime, mark = clock, markText, heart, children }: Props = $props();
let open = $state(true);
</script>

<div class="day">
  <h2 class="divider">
    <HeadingMark svg={mark} text={markText} lead={heart === undefined ? undefined : heartLead} />
    <button type="button" aria-expanded={open} onclick={() => (open = !open)}>
      {#if name}{#each name as part, index (index)}{#if part.bold}<b>{part.text}</b>{:else}{part.text}{/if}{/each}{:else}{#if weekday}<b
          >{weekday}</b>{/if} {date}{/if}
    </button>
    {#if runtime}<span class="runtime"><span class="icon"><Icon svg={clock} /></span><span class="hidden"
        >Watch time </span><strong>{runtime}</strong></span>{/if}
  </h2>
  {#if open}{@render children()}{/if}
</div>

{#snippet heartLead()}
  <span class={['heart', { unrated: heart === null }]} style:color={heart ? `var(--rating-${heart})` : undefined}><Icon
      svg={heart ? heartSolid : heartOutline} /></span>
{/snippet}

<style>
.divider {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-block-end: 2px;
  border-block-end: 1px solid var(--color-separator);

  & button {
    min-block-size: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
}

/* A rating group's heart, in the rating's color: an outline for Unrated. */
.heart {
  display: flex;

  &.unrated {
    color: var(--color-text-muted);
  }
}

/* The day's runtime in a list header's stat look: the blue clock, then the time in bold. */
.runtime {
  display: inline-flex;
  align-items: center;
  font-family: var(--font-headings);
}

.icon {
  display: inline-flex;
  margin-inline-end: var(--space-stat);
  color: var(--color-stat-count);
  font-size: var(--font-size-stat-icon);
  line-height: 1;
}

.hidden {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

strong {
  color: var(--color-stat-number);
  font-size: var(--font-size-stat-number);
  font-weight: var(--font-weight-headings-heavy);
}
</style>
