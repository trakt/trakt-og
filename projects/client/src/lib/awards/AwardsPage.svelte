<script lang="ts">
import EmptyState from '#lib/components/empty/EmptyState.svelte';
import SubpageFrame from '#lib/components/summary/SubpageFrame.svelte';
import chartSimple from '#lib/icons/regular/chart-simple.svg?raw';
import SeoHead from '#lib/seo/SeoHead.svelte';
import { toSubpageSeo } from '#lib/seo/pages/toSubpageSeo.ts';
import StatsSection from '#lib/stats/StatsSection.svelte';
import AwardCeremony from './AwardCeremony.svelte';
import AwardTiles from './AwardTiles.svelte';
import type { loadAwardsPage } from './loadAwardsPage.ts';

const { data }: { data: Awaited<ReturnType<typeof loadAwardsPage>> } = $props();
const sections = $derived(
  data.ceremonies.length > 0
    ? [
        { label: 'Overview', href: '#overview' },
        ...data.ceremonies.map(({ slug, name, count }) => ({ label: name, href: `#${slug}`, count })),
      ]
    : [],
);
</script>

<SeoHead
  {...toSubpageSeo({
    title: data.media.item.title,
    href: data.media.href,
    parents: data.media.parents,
    subpage: 'Awards',
    image: data.media.preview,
  })}
/>

<SubpageFrame {...data} label="Awards" {sections}>
  <div class="awards">
    {#if data.ceremonies.length > 0}
      <StatsSection id="overview" title="Awards" icon={chartSimple}>
        <AwardTiles tiles={data.tiles} />
      </StatsSection>
      <div class="ceremonies">
        {#each data.ceremonies as ceremony (ceremony.slug)}<AwardCeremony {ceremony} />{/each}
      </div>
    {:else}
      <EmptyState />
    {/if}
  </div>
</SubpageFrame>

<style>
.awards {
  padding-block-end: var(--space-stats-section);
}

.ceremonies {
  margin-block-start: var(--space-stats-section);
}
</style>
