<!--
  One year of a ceremony on a title's awards page, like a year in a person's credits: the year in Box Office's figures
  on the rail, under a gold mark when it has a win and a gray one when it doesn't, then its awards as rows. A rule
  above each year, so the first sits under the ceremony's heading. The rail stays pinned under the site header while
  its year scrolls by.
    <AwardYear {year} />
-->
<script lang="ts">
import AwardRow from './AwardRow.svelte';
import type { AwardCeremonyYear } from './toAwardCeremonies.ts';

const { year }: { year: AwardCeremonyYear } = $props();
</script>

<div class="year">
  <h3 class={['rail', { won: year.won > 0 }]}>
    <span class="figure">{year.year}</span>
  </h3>
  <ul class="awards">
    {#each year.awards as award (award.key)}<AwardRow {award} />{/each}
  </ul>
</div>

<style>
.year {
  display: grid;
  grid-template-columns: var(--person-credits-year-width) minmax(0, 1fr);
  gap: var(--person-credits-year-gap);
  align-items: start;
  padding-block: var(--award-year-padding);
  border-block-start: 1px solid var(--color-separator);
}

.rail {
  position: sticky;
  inset-block-start: calc(var(--header-height) + var(--person-credits-year-sticky-gap));
  display: grid;
  margin: 0;
  padding-block-start: var(--award-row-padding);

  &::before {
    content: '';
    inline-size: var(--person-credits-year-mark-width);
    block-size: var(--person-credits-year-mark-height);
    margin-block-end: var(--person-credits-year-mark-gap);
    border-radius: var(--radius-person-eras-bar);
    background-color: var(--color-award-nominee);
  }

  &.won::before {
    background-color: var(--color-award-won);
  }
}

.figure {
  font-family: var(--font-person-credits-year);
  font-size: var(--font-size-person-credits-year);
  font-weight: var(--font-weight-headings);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-person-credits-year);
}

.awards {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
