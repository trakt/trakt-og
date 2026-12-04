<!--
  A summary's Sentiment section, above Comments: what popular comments say, in boxes that line up. A VIP gets one box
  with the pros and cons on the left, beside the Summary and Highlight boxes stacked on the right (their titles for
  screen readers only, the highlight marked in og's red with its people in bold); whichever side is shorter
  stretches, so the edges stay even. Everyone else signed in gets a pros box and a cons box side by side, as tall as
  each other. Each list opens with its title, then a green up caret for each pro and a red down one for each con. The verdict is a tinted tag beside the heading.
  In a narrow column the boxes stack.
    <SentimentSection {sentiment} />
-->
<script lang="ts">
import CommentTag from '#lib/components/comments/CommentTag.svelte';
import Icon from '#lib/icons/Icon.svelte';
import caretDown from '#lib/icons/solid/caret-down.svg?raw';
import caretUp from '#lib/icons/solid/caret-up.svg?raw';
import type { Sentiment } from '#lib/sentiment/Sentiment.ts';
import { capitalize } from '#lib/utils/capitalize.ts';
import SectionHeading from './SectionHeading.svelte';

const { sentiment }: { sentiment: Sentiment } = $props();

const reads = $derived(
  [
    { id: 'summary', label: 'Summary', parts: sentiment.analysis },
    { id: 'highlight', label: 'Highlight', parts: sentiment.highlight },
  ].flatMap(({ parts, ...read }) => (parts ? [{ ...read, parts }] : [])),
);
const lists = $derived(
  [
    { tone: 'pro', title: 'Pros', items: sentiment.pros, svg: caretUp },
    { tone: 'con', title: 'Cons', items: sentiment.cons, svg: caretDown },
  ].filter(({ items }) => items.length > 0),
);
</script>

<!-- Links are people's API slugs, and resolve() only takes literal routes. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#snippet group(list: (typeof lists)[number])}
  <div class={['group', list.tone]}>
    <h3 class="label">{list.title}</h3>
    <ul class="list" aria-label={list.title}>
      {#each list.items as item, i (i)}<li><span class="bullet"><Icon svg={list.svg} fixedWidth /></span>{item}</li>{/each}
    </ul>
  </div>
{/snippet}

<section id="sentiment" class="summary-sentiment">
  <SectionHeading title="Sentiment">
    {#snippet tag()}
      <CommentTag color="var(--color-sentiment-{sentiment.verdict})" tint>{capitalize(sentiment.verdict)}</CommentTag>
    {/snippet}
  </SectionHeading>
  <div class={['layout', { read: reads.length > 0 && lists.length > 0 }]} style:--reads={reads.length}>
    {#if reads.length > 0 && lists.length > 0}
      <div class="box lists-box">{#each lists as list (list.tone)}{@render group(list)}{/each}</div>
    {/if}
    {#each reads as read (read.id)}
      <div class={['box', 'read-box', read.id]}>
        <h3 class="visually-hidden">{read.label}</h3>
        <p class="text">
          {#each read.parts as part, i (i)}{#if part.href}<a href={part.href}>{part.text}</a>{:else}{part.text}{/if}{/each}
        </p>
      </div>
    {/each}
    {#if reads.length === 0}
      {#each lists as list (list.tone)}<div class="box">{@render group(list)}</div>{/each}
    {/if}
  </div>
</section>

<style>
.summary-sentiment {
  container-type: inline-size;
}

/* Equal columns for the free boxes; a VIP's lists' box on the left, spanning the rows of the reads beside it. */
.layout {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: var(--space-sentiment-boxes);
  margin-block-start: var(--gutter);

  &.read {
    grid-template-columns: var(--sentiment-columns);
    grid-auto-flow: row;
  }
}

.read .lists-box {
  grid-column: 1;
  grid-row: 1 / span var(--reads);
}

.read .read-box {
  grid-column: 2;
}

/* Under this the columns get too narrow, so the boxes stack. */
@container (width < 700px) {
  .layout,
  .layout.read {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-flow: row;
  }

  .read .read-box,
  .read .lists-box {
    grid-column: auto;
    grid-row: auto;
  }
}

.box {
  display: grid;
  gap: var(--space-sentiment-lists);
  align-content: start;
  min-inline-size: 0;
  padding: var(--space-sentiment-box);
  border: 1px solid var(--color-comment-bubble-border);
  border-radius: var(--radius-comment-bubble-round);
  background-color: var(--color-comment-featured-bg);
}

/* The highlight is the box to read first: og's red down its edge and washed into the box. */
.highlight {
  position: relative;
  overflow: hidden;
  padding-inline-start: var(--space-sentiment-highlight-start);
  border-color: color-mix(in srgb, var(--color-sentiment-highlight) var(--sentiment-highlight-line), var(--color-comment-bubble-border));
  background-color: color-mix(in srgb, var(--color-sentiment-highlight) var(--sentiment-highlight-wash), var(--color-comment-featured-bg));

  &::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: var(--sentiment-highlight-stripe);
    background-color: var(--color-sentiment-highlight);
  }

  & a {
    font-weight: var(--font-weight-headings-heavy);
  }
}


.label {
  margin: 0;
  color: var(--color-sentiment-label);
  font-size: var(--font-size-sentiment-label);
  font-weight: var(--font-weight-headings-heavy);
  letter-spacing: var(--letter-spacing-sentiment-label);
  text-transform: uppercase;
}

.text {
  margin: 0;
}

.group {
  display: grid;
  gap: var(--space-sentiment-title-list);
  align-content: start;
}


/* The caret is the bullet. */
.list {
  display: grid;
  gap: var(--space-sentiment-items);
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    display: flex;
    gap: var(--space-sentiment-caret);
  }
}

/* As tall as the item's first line, with the caret centered in it. */
.bullet {
  display: inline-flex;
  flex: none;
  align-items: center;
  block-size: 1lh;
}

.pro .list :global(.icon) {
  color: var(--color-sentiment-pro);
}

.con .list :global(.icon) {
  color: var(--color-sentiment-con);
}
</style>
