<!--
  The awards page's tiles, like the stats page's Community: wins, nominations, ceremonies and people, each ruled and
  iconed in its color, with the number.
-->
<script lang="ts">
import Icon from '#lib/icons/Icon.svelte';
import calendar from '#lib/icons/regular/calendar-days.svg?raw';
import star from '#lib/icons/regular/star.svg?raw';
import userGroup from '#lib/icons/regular/user-group.svg?raw';
import trophy from '#lib/icons/solid/trophy.svg?raw';
import type { AwardTile } from './toAwardTiles.ts';

const { tiles }: { tiles: readonly AwardTile[] } = $props();

const looks: Record<AwardTile['kind'], { readonly icon: string; readonly color: string }> = {
  wins: { icon: trophy, color: 'var(--color-award-won)' },
  nominations: { icon: star, color: 'var(--color-award-nominee)' },
  ceremonies: { icon: calendar, color: 'var(--color-strip-watchers)' },
  people: { icon: userGroup, color: 'var(--color-strip-plays)' },
};
</script>

<ul class="tiles">
  {#each tiles as tile (tile.kind)}
    <li class="tile" style:--color={looks[tile.kind].color}>
      <span class="label"><span class="glyph"><Icon svg={looks[tile.kind].icon} /></span>{tile.title}</span>
      <span class="value">{tile.value}</span>
    </li>
  {/each}
</ul>

<style>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(var(--stats-tile-min), 1fr));
  gap: var(--space-stats-tiles);
  margin: 0;
  padding: 0;
  list-style: none;
}

.tile {
  padding: var(--space-stats-tile);
  border-block-start: var(--stats-tile-rule) solid var(--color);
  border-end-start-radius: var(--radius-stats-tile);
  border-end-end-radius: var(--radius-stats-tile);
  background-color: var(--color-stats-tile-bg);
}

.label {
  display: flex;
  align-items: center;
  gap: var(--strip-item-gap);
  color: var(--color-genre-label);
  font-family: var(--font-headings);
  font-size: var(--font-size-genre-label);
  font-weight: var(--font-weight-headings);
  text-transform: uppercase;
}

.glyph {
  display: inline-flex;
  color: var(--color);
}

.value {
  display: block;
  margin-block-start: var(--space-stats-tile-value);
  font-family: var(--font-headings);
  font-size: var(--font-size-stats-tile-value);
  font-weight: var(--font-weight-headings-heavy);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-genre-share);
}
</style>
