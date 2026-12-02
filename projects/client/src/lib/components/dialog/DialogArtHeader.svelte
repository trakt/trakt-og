<!--
  The art header on top of the notes and list dialogs: the item's fanart, a strip of the list's posters, or a striped
  placeholder for a new list, under a dark glass shade, with card tags over the title and `children` under it (a
  report's permalink). `full` shows the whole fanart, uncropped, for a dialog about the art itself (Set as cover
  image). `loading` shimmers in the art's place while it's on its way, with the title already over it. Pass it the id a
  Dialog `header` snippet hands over. Goes with `<Dialog variant="art">`, whose glass close sits in its corner.
    <DialogArtHeader {id} title="The Social Network" year={2010} fanart={url} tags={[{ text: 'Favorite', kind: 'favorite' }]} />
-->
<script lang="ts">
import type { Snippet } from 'svelte';
import Shimmer from '#lib/components/loading/Shimmer.svelte';
import CardTag from '#lib/components/media/CardTag.svelte';
import type { CardTag as Tag } from '#lib/components/media/CardTag.ts';

interface Props {
  id: string;
  title: string;
  year?: number | null;
  tags?: readonly Tag[];
  fanart?: string;
  /** A list's first posters, side by side, when there's no fanart. */
  posters?: readonly string[];
  /** The whole fanart at its own shape, not a band of it. */
  full?: boolean;
  /** The art is still loading. */
  loading?: boolean;
  children?: Snippet;
}

const { id, title, year, tags = [], fanart, posters = [], full = false, loading = false, children }: Props = $props();
</script>

<header class={['art-header', { full }]}>
  {#if loading}
    <span class="art waiting"><Shimmer inline="100%" block="100%" /></span>
  {:else if fanart}
    <img class="art" src={fanart} alt="" />
  {:else if posters.length > 0}
    <div class="art posters">{#each posters as poster, i (i)}<img src={poster} alt="" />{/each}</div>
  {:else}
    <div class="art empty"></div>
  {/if}
  <div class="titles">
    {#if tags.length > 0}<p class="tags">{#each tags as tag, i (i)}<CardTag {...tag} />{/each}</p>{/if}
    <h2 {id}>{title}{#if year}<span class="year">{year}</span>{/if}</h2>
    {@render children?.()}
  </div>
</header>

<style>
.art-header {
  position: relative;
  display: grid;
  align-content: end;
  min-block-size: var(--dialog-art-header-min-height);
  overflow: hidden;
  color: var(--color-card-text);

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: var(--gradient-dialog-art-shade);
  }
}

/* The art in full color, shaded only along the bottom where the tags and title sit. */
.full {
  aspect-ratio: var(--dialog-art-full-ratio);

  &::before {
    background: var(--gradient-dialog-art-full-shade);
  }

  & .art {
    object-position: center;
  }
}

.art {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
  object-position: center 30%;
}

.posters {
  display: flex;

  & img {
    flex: 1;
    min-inline-size: 0;
    object-fit: cover;
  }
}

.empty {
  background: var(--gradient-dialog-art-empty);
}

/* The shimmer runs edge to edge, square under the dialog's own corners. */
.waiting {
  display: flex;

  & :global(.shimmer) {
    border-radius: 0;
  }
}

/* Clear of the glass close in the corner. */
.titles {
  position: relative;
  z-index: 2;
  display: grid;
  gap: var(--dialog-art-header-gap);
  padding: var(--dialog-art-header-padding);
  padding-inline-end: calc(var(--dialog-art-close-size) + 2 * var(--dialog-art-close-offset));
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--dialog-art-tags-gap);
  margin: 0;
}

h2 {
  margin: 0;
  font-family: var(--font-headings);
  font-size: var(--font-size-dialog-art-title);
  font-weight: var(--font-weight-headings-heavy);
  line-height: var(--line-height-dialog-art-title);
  text-shadow: var(--text-shadow-headings);
  text-wrap: balance;
}

.year {
  margin-inline-start: var(--dialog-art-year-gap);
  color: var(--color-dialog-art-year);
  font-size: var(--font-size-dialog-art-year);
  font-weight: var(--font-weight-headings-light);
}
</style>
