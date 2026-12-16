<!--
  The list dialogs' default sort: a labelled sort dropdown, with the list page's flyouts, joined to its direction
  button. The trigger says the order in words in a pill after the sort ("Rank [first to last]"), so the direction icon
  reads at a glance. `picks` offers a VIP's watchlist sorts, For You and Clean Up, which have one order each. A saved
  sort the field doesn't offer still shows its name.
    <ListSortField bind:by bind:how />
-->
<script lang="ts">
import FieldLabel from '#lib/components/dialog/FieldLabel.svelte';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import SortDirection from '#lib/components/dropdown/SortDirection.svelte';
import {
  findListSort,
  hasSortDirection,
  listItemSorts,
  listSortHow,
  listSortLabel,
  reverseHow,
  watchlistPickSorts,
} from '#lib/lists/listItemSorts.ts';
import SortMenu from '#lib/components/sort/SortMenu.svelte';
import SortLabel from '#lib/components/sort/SortLabel.svelte';
import { sortDirectionHint } from '#lib/lists/sortDirectionHint.ts';

interface Props {
  by: string;
  how: string;
  /** A VIP's own watchlist: For You and Clean Up on top. */
  picks?: boolean;
  disabled?: boolean;
}

let { by = $bindable(), how = $bindable(), picks = false, disabled = false }: Props = $props();
const id = $props.id();
// The API saves every sort but the ones it can't order by itself.
const sorts = $derived([...(picks ? watchlistPickSorts : []), ...listItemSorts].filter((sort) => !sort.browseOnly));
const hint = $derived(sortDirectionHint(by, how));
</script>

<div role="group" aria-labelledby="{id}-label">
  <FieldLabel text="Default sorting" id="{id}-label" />
  <span class="sort">
    <Dropdown joined block>
      {#snippet trigger()}<SortLabel sort={findListSort(by)} fallback={listSortLabel(by)} />{#if hint}<span class="hint">{hint}</span>{/if}{/snippet}
      <SortMenu {sorts} current={by} onpick={(sort) => {
        by = sort.by;
        how = listSortHow(sort.by);
      }} />
    </Dropdown>
    <!-- Flipped is away from the sort's own direction; Random and the picks have none. -->
    <SortDirection joined descending={listSortHow(by) === 'desc'} disabled={disabled || !hasSortDirection(by)}
      bind:flipped={() => how !== listSortHow(by), (flipped) => (how = reverseHow(by, flipped))} />
  </span>
</div>

<style>
/* The order in words, as a quiet tag pill after the sort's name. */
.hint {
  display: inline-block;
  margin-inline-start: var(--list-sort-hint-gap);
  padding: var(--list-sort-hint-padding);
  border-radius: var(--radius-search-pill);
  background-color: var(--color-tag-pill-bg);
  box-shadow: inset 0 0 0 1px var(--color-tag-pill-line);
  color: var(--color-dropdown-note);
  font-size: var(--font-size-search-pill);
  font-weight: var(--font-weight-headings);
  line-height: 1;
  vertical-align: middle;
}

/* Ten rows tall and scrolling, like the list page's sort, so it fits under or over the field. */
.sort {
  display: flex;
  align-items: center;

  & > :global(.dropdown) {
    flex: 1;
    min-inline-size: 0;
  }
}
</style>
