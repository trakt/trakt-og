<!--
  One ceremony on a title's awards page: its name over its icon as a watermark, its night as a tag, and at the far end
  a ring filled to the share won ("2 won / 5 nominations"), then its years down a rail like a person's credits. The id
  is the sidebar's anchor.
    <AwardCeremony {ceremony} />
-->
<script lang="ts">
import HeadingMark from '#lib/components/heading/HeadingMark.svelte';
import TagPills from '#lib/components/labels/TagPills.svelte';
import Icon from '#lib/icons/Icon.svelte';
import { pieSvg } from '#lib/icons/pieSvg.ts';
import { countLabel } from '#lib/utils/countLabel.ts';
import { formatCount } from '#lib/utils/formatCount.ts';
import AwardYear from './AwardYear.svelte';
import { ceremonyIcon } from './ceremonyIcon.ts';
import type { AwardCeremony } from './toAwardCeremonies.ts';

const { ceremony }: { ceremony: AwardCeremony } = $props();
</script>

<section id={ceremony.slug} aria-labelledby="{ceremony.slug}-heading">
  <header>
    <h2 id="{ceremony.slug}-heading"><HeadingMark svg={ceremonyIcon(ceremony.slug)} />{ceremony.name}</h2>
    <TagPills tags={[{ text: ceremony.when }]} />
    <p class={['tally', { won: ceremony.won > 0 }]}>
      <Icon svg={pieSvg(ceremony.won / ceremony.count)} />{#if ceremony.won > 0}<b>{formatCount(ceremony.won)} won</b
        ><span aria-hidden="true">/</span>{/if}{countLabel(ceremony.count, 'nomination')}
    </p>
  </header>
  {#each ceremony.years as year (year.year)}<AwardYear {year} />{/each}
</section>

<style>
section:not(:first-child) {
  margin-block-start: var(--space-stats-section);
}

header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-award-heading);
  padding-block-end: var(--space-award-heading);
}

h2 {
  position: relative;
  isolation: isolate;
  margin-block: 0;
}

.tally {
  display: inline-flex;
  align-items: center;
  gap: var(--strip-item-gap);
  margin: 0 0 0 auto;
  color: var(--color-genre-count);
  font-size: var(--font-size-award-tally);

  & :global(svg) {
    color: var(--color-award-nominee);
  }

  &.won :global(svg) {
    color: var(--color-award-won);
  }

  b {
    color: var(--color-text);
  }
}
</style>
