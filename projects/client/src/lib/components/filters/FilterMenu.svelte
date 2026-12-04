<!--
  OG's filter eye (`#filter-fade-hide`): a dropdown behind an eye icon that turns red while any filter is on, with
  a red count badge, filled with FadeHideItems. It stays open while you pick, so several filters go on in one visit.
-->
<script lang="ts">
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import Icon from '#lib/icons/Icon.svelte';
import eye from '#lib/icons/regular/eye.svg?raw';
import type { Snippet } from 'svelte';

interface Props {
  /** Something is filtered out. */
  active: boolean;
  /** The selected options, badged when above 0. */
  count?: number;
  children: Snippet;
}

const { active, count = 0, children }: Props = $props();
</script>

<span class={['filter-menu', { active }]}>
  <Dropdown variant="icon" multiple label={count > 0 ? `Filters (${count} on)` : 'Filters'} tooltip="Filters">
    {#snippet trigger()}<span class="eye"><Icon svg={eye} />{#if count > 0}<span
          class="badge"
          aria-hidden="true"
        >{count.toLocaleString('en-US')}</span>{/if}</span>{/snippet}
    {@render children()}
  </Dropdown>
</span>

<style>
.filter-menu {
  position: relative;
  display: inline-flex;
  color: var(--color-tool);
  font-family: var(--font-body);
  font-size: var(--font-size-base);
  font-weight: normal;

  &:hover {
    color: var(--color-tool-hover);
  }

  &.active {
    color: var(--brand-primary);
    --caret-color: var(--brand-primary);
  }
}

.eye {
  position: relative;
  display: inline-flex;
  font-size: var(--font-size-tool);
  line-height: 1;
  transition: color 0.5s;
}

/* The count of filters that are on, over the eye's top-right. */
.badge {
  position: absolute;
  inset-block-start: calc(var(--tool-badge-size) / -2);
  inset-inline-end: calc(var(--tool-badge-size) / -2);
  min-inline-size: var(--tool-badge-size);
  block-size: var(--tool-badge-size);
  padding-inline: var(--space-tool-badge);
  border-radius: var(--tool-badge-size);
  background-color: var(--brand-primary);
  color: var(--color-text-inverse);
  font-family: var(--font-headings);
  font-size: var(--font-size-tool-badge);
  font-weight: var(--font-weight-headings-heavy);
  line-height: var(--tool-badge-size);
  text-align: center;
  pointer-events: none;
}
</style>
