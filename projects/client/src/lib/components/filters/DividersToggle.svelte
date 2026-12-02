<!--
  OG's "Toggle Dividers" icon: shows or hides every divider, red and slashed through while they're hidden. The choice is kept in a cookie,
  so SSR renders the same: `filter-hide-dividers` for the day dividers, and the list pages' sort dividers their own.
    <DividersToggle bind:shown={dividers} />
    <DividersToggle bind:shown={dividers} cookie="filter-hide-list-dividers" label="Sort dividers" />
-->
<script lang="ts">
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import Icon from '#lib/icons/Icon.svelte';
import dividers from '#lib/icons/regular/arrows-to-dotted-line.svg?raw';

let {
  shown = $bindable(),
  cookie = 'filter-hide-dividers',
  label = 'Day dividers',
}: { shown: boolean; cookie?: string; label?: string } = $props();

function toggle() {
  shown = !shown;
  document.cookie = `${cookie}=${shown ? '' : '1'}; path=/; samesite=lax; max-age=${shown ? 0 : 31_536_000}`;
}
</script>

<Tooltip text="Toggle dividers">
  {#snippet trigger(tooltip)}
    <button type="button" class={['toggle', { selected: !shown }]} aria-label={label} aria-pressed={shown}
      onclick={toggle} {...tooltip}>
      <span class="icon"><Icon svg={dividers} /></span>
    </button>
  {/snippet}
</Tooltip>

<style>
.toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-tool-caret);
  min-inline-size: var(--tool-size);
  min-block-size: var(--tool-size);
  padding: 0 0;
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--color-tool);
  font-size: var(--font-size-tool);
  line-height: 1;
  text-decoration: none;
  vertical-align: middle;
  transition: color 0.5s, background-color 0.2s;

  &:is(:hover, :focus-visible) {
    background-color: var(--color-tool-hover-bg);
    color: var(--color-tool-hover);
    --caret-color: currentcolor;
  }

  &.selected {
    color: var(--brand-primary);

    & .icon::after {
      content: '';
      position: absolute;
      inset-block: var(--tool-slash-overhang);
      inset-inline-start: 50%;
      inline-size: var(--tool-slash-width);
      border-radius: var(--tool-slash-width);
      background: currentcolor;
      translate: -50% 0;
      rotate: -45deg;
    }
  }
}

.icon {
  position: relative;
  display: inline-flex;
}
</style>
