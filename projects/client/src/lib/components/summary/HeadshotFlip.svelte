<!--
  A person's summary poster that opens on their portrait in character when they came from a cast list that showed one.
  Once a portrait has loaded, the other side peeks out from behind the poster's top corner, tilted like a second card
  in a stack. Clicking it shuffles the stack: that card grows to the front as the poster tucks in behind. Someone
  without a portrait is their headshot alone.
-->
<script lang="ts">
import { flushSync } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { prefersReducedMotion } from 'svelte/motion';
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import { fallbackChain } from '#lib/images/castHeadshot.ts';
import SummaryPoster from './SummaryPoster.svelte';

interface Props {
  headshot: string;
  /** Portraits of them in character to try, best first. */
  portraits?: readonly string[];
  /** What shows if an image fails to load (a person's silhouette, by gender). */
  placeholder: string;
  alt: string;
}

const { headshot, portraits = [], placeholder, alt }: Props = $props();
const id = $props.id();

// The portrait that loaded, once one has: the broken-image handler walks the chain to the first that does.
let found = $state<string>();
let side = $state<'portrait' | 'headshot'>('portrait');
const image = $derived(side === 'headshot' ? headshot : (found ?? fallbackChain(portraits, headshot)));
const behind = $derived(side === 'headshot' ? found : headshot);
const label = $derived(side === 'portrait' ? 'Show headshot' : 'Show portrait');
// Each side keeps its name wherever it sits, so the shuffle moves it from one spot to the other.
const named = (which: 'portrait' | 'headshot') => (found ? `headshot-flip-${id}-${which}` : undefined);

const withoutFallback = (url: string) => url.split('#')[0] ?? url;

const settled: Attachment<HTMLElement> = (node) => {
  const candidates = new Set(portraits);
  const check = () => {
    const shown = node.querySelector('img');
    if (!shown?.complete || shown.naturalWidth === 0) return;
    const src = withoutFallback(shown.currentSrc || shown.src);
    if (candidates.has(src)) found = src;
  };
  check();
  node.addEventListener('load', check, true);
  return () => node.removeEventListener('load', check, true);
};

const decoded = (src: string) => {
  const next = new Image();
  next.src = src;
  return next.decode().catch(() => {});
};

async function flip() {
  if (!behind) return;
  await decoded(behind);
  const swap = () => {
    side = side === 'portrait' ? 'headshot' : 'portrait';
  };
  if (prefersReducedMotion.current || !document.startViewTransition) {
    swap();
    return;
  }
  // Only the two cards move; the rest of the page stays live rather than a snapshot, which loses the header's blur.
  const root = document.documentElement;
  root.dataset.headshotFlip = '';
  document.startViewTransition(() => flushSync(swap)).finished.finally(() => delete root.dataset.headshotFlip);
}
</script>

<div class="headshot-flip">
  {#if found && behind}
    <Tooltip text={label} placement="left">
      {#snippet trigger(tooltip)}
        <button type="button" class="peek" aria-label={label} onclick={flip} {...tooltip}
          style:view-transition-name={named(side === 'portrait' ? 'headshot' : 'portrait')}>
          <img src={behind} alt="" data-placeholder={placeholder} />
        </button>
      {/snippet}
    </Tooltip>
  {/if}
  <div class="card" {@attach settled} style:view-transition-name={named(side)}>
    <SummaryPoster {image} {placeholder} {alt} />
  </div>
</div>

<style>
.headshot-flip {
  position: relative;
}

.card {
  position: relative;
  view-transition-class: headshot-flip headshot-flip-front;
}

/* Tucked behind the poster's top corner and tilted out, sliding further on hover; it slides out the first time. */
.peek {
  position: absolute;
  inset-block-start: var(--headshot-peek-top);
  inset-inline-start: var(--headshot-peek-offset);
  inline-size: var(--headshot-peek-width);
  min-block-size: 0;
  padding: 0;
  overflow: hidden;
  border: var(--summary-poster-border-width) solid var(--color-summary-poster-border);
  border-radius: var(--radius-summary-poster-outer);
  background-color: var(--color-card-bg);
  box-shadow: var(--shadow-summary-poster);
  cursor: pointer;
  rotate: calc(-1 * var(--headshot-peek-tilt));
  transition: inset-inline-start var(--transition-headshot-peek), rotate var(--transition-headshot-peek);
  view-transition-class: headshot-flip;

  @starting-style {
    inset-inline-start: 0;
    rotate: 0deg;
  }

  &:is(:hover, :focus-visible) {
    inset-inline-start: var(--headshot-peek-offset-hover);
    rotate: calc(-1 * var(--headshot-peek-tilt-hover));
  }

  & img {
    display: block;
    inline-size: 100%;
    aspect-ratio: var(--ratio-poster);
    border-radius: var(--radius-summary-poster);
    object-fit: cover;
  }
}

:global(::view-transition-group(.headshot-flip)) {
  animation-duration: var(--duration-headshot-shuffle);
  animation-timing-function: var(--easing-headshot-shuffle);
}

/* The card coming forward stays on top the whole way; Safari otherwise keeps the old front card over it. */
:global(::view-transition-group(.headshot-flip-front)) {
  z-index: 1;
}

/* Each card's picture is the same before and after, so it moves as it is rather than crossfading. */
:global(:root[data-headshot-flip]) {
  view-transition-name: none;
}

:global(::view-transition-old(.headshot-flip)) {
  display: none;
}

:global(::view-transition-new(.headshot-flip)) {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .peek {
    transition: none;
  }
}
</style>
