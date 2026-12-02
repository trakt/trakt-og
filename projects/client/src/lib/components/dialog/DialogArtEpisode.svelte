<!--
  An episode's line under its show's title in a DialogArtHeader: the number in bold, then the title, blurred until
  clicked while the viewer's spoiler settings hide it. The check-in and cover image dialogs head an episode this way.
    <DialogArtHeader {id} title="Breaking Bad" {fanart}><DialogArtEpisode id={73482} number="1x01" title="Pilot" /></DialogArtHeader>
-->
<script lang="ts">
import MediaSpoiler from '#lib/components/summary/MediaSpoiler.svelte';

interface Props {
  /** The episode's Trakt id, for its spoiler state. */
  id: number;
  /** "1x01" */
  number: string;
  title?: string;
}

const { id, number, title }: Props = $props();
</script>

<p class="episode">
  <span class="number">{number}</span>
  {#if title}
    <MediaSpoiler target={{ type: 'episode', id }} kind="title" inline>{title}</MediaSpoiler>
  {/if}
</p>

<style>
.episode {
  margin: calc(var(--dialog-art-episode-gap) - var(--dialog-art-header-gap)) 0 0;
  font-family: var(--font-headings);
  font-size: var(--font-size-dialog-art-episode);
  font-weight: var(--font-weight-headings);
  text-shadow: var(--text-shadow-headings);
}

.number {
  font-weight: var(--font-weight-headings-heavy);
}
</style>
