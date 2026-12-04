<!--
  Show All, then the fade and hide options inside a FilterMenu, as one list with a rule between groups. With both, each
  row ends in a Fade icon and a Hide icon, named once at the end of the Show All row, and picks one or neither. With
  only one, the whole row toggles its icon, still named in the Show All row. `hideDisabled` turns off the Hide icons it gives a reason for, with that
  reason as the icon's tooltip.
-->
<script lang="ts" generics="Option extends string">
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import Icon from '#lib/icons/Icon.svelte';
import fadeIcon from '#lib/icons/regular/circle-half-stroke.svg?raw';
import hideIcon from '#lib/icons/regular/eye-slash.svg?raw';
import { fadeHideGroup } from './fadeHide.ts';

type Section = 'fade' | 'hide';
type Row = { id: Option; label: string; sections: readonly Section[]; divided: boolean };

interface Props {
  value: { fade: readonly Option[]; hide: readonly Option[] };
  fadeOptions: readonly { id: Option; label: string }[];
  hideOptions?: readonly { id: Option; label: string }[];
  hideDisabled?: (id: Option) => string | undefined;
  onchange: (next: { fade: Option[]; hide: Option[] }) => void;
  onreset?: () => void;
}
const { value, fadeOptions, hideOptions = fadeOptions, hideDisabled, onchange, onreset }: Props = $props();

const SECTIONS = { fade: { label: 'Fade', icon: fadeIcon }, hide: { label: 'Hide', icon: hideIcon } } as const;
const optionsOf = (section: Section) => (section === 'fade' ? fadeOptions : hideOptions);
const sections = $derived((['fade', 'hide'] as const).filter((section) => optionsOf(section).length > 0));
const rows = $derived.by((): Row[] => {
  const all = [...fadeOptions, ...hideOptions.filter(({ id }) => !fadeOptions.some((option) => option.id === id))];
  return all.map(({ id, label }, index) => ({
    id,
    label,
    sections: sections.filter((section) => optionsOf(section).some((option) => option.id === id)),
    divided: index > 0 && fadeHideGroup(id) !== fadeHideGroup(all[index - 1]?.id ?? id),
  }));
});

const pickedOf = (id: Option): Section | undefined =>
  value.hide.includes(id) ? 'hide' : value.fade.includes(id) ? 'fade' : undefined;

// A row fades or hides, never both: picking one drops the other.
function toggle(section: Section, id: Option) {
  const on = pickedOf(id) === section;
  onchange({
    fade: [...value.fade.filter((other) => other !== id), ...(section === 'fade' && !on ? [id] : [])],
    hide: [...value.hide.filter((other) => other !== id), ...(section === 'hide' && !on ? [id] : [])],
  });
}
function reset() {
  onchange({ fade: [], hide: [] });
  onreset?.();
}
</script>

{#snippet pick(row: Row, section: Section, whole: boolean)}
  {@const disabled = section === 'hide' ? hideDisabled?.(row.id) : undefined}
  {@const name = `${SECTIONS[section].label} ${row.label}`}
  {#if disabled}
    <Tooltip text={disabled} placement="right">
      {#snippet trigger(tooltip)}
        <button type="button" class={whole ? 'whole' : 'toggle'} aria-pressed="false" aria-disabled="true"
          aria-label={whole ? undefined : name} {...tooltip}>
          {#if whole}<span class="name" data-label={row.label}>{row.label}</span>{/if}<Icon svg={SECTIONS[section].icon} fixedWidth />
        </button>
      {/snippet}
    </Tooltip>
  {:else}
    <button type="button" class={whole ? 'whole' : 'toggle'} aria-pressed={pickedOf(row.id) === section}
      aria-label={whole ? undefined : name} onclick={() => toggle(section, row.id)}>
      {#if whole}<span class="name" data-label={row.label}>{row.label}</span>{/if}<Icon svg={SECTIONS[section].icon} fixedWidth />
    </button>
  {/if}
{/snippet}

<ul>
  <li class="all">
    <button type="button" onclick={reset}>Show All</button>
    <span class="legend" aria-hidden="true">
      {#each sections as section (section)}<span>{SECTIONS[section].label}</span>{/each}
    </span>
  </li>
</ul>
<hr />
<ul>
  {#each rows as row (row.id)}
    {@const picked = pickedOf(row.id)}
    {#if row.divided}<li role="presentation"><hr /></li>{/if}
    <li class={['option', picked]}>
      {#if sections.length === 1}
        {@render pick(row, sections[0] ?? 'fade', true)}
      {:else}
        <span class="label name" data-label={row.label}>{row.label}</span>
        <span class="icons">
          {#each sections as section (section)}
            {#if row.sections.includes(section)}{@render pick(row, section, false)}{:else}<span class="slot"></span>{/if}
          {/each}
        </span>
      {/if}
    </li>
  {/each}
</ul>

<style>
.all {
  display: flex;
  align-items: center;
  gap: var(--space-menu-row-inline);

  & > button {
    flex: 1;
  }
}

.legend,
.icons {
  display: flex;
  flex: none;
}

.legend > span {
  inline-size: var(--size-menu-fade-hide);
  color: var(--color-menu-header);
  font-size: var(--font-size-menu-legend);
  font-weight: var(--font-weight-menu-header);
  letter-spacing: var(--letter-spacing-menu-header);
  text-align: center;
  text-transform: uppercase;
}

.option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-menu-check);

  & .label {
    padding-inline-start: var(--space-menu-row-inline);
    white-space: nowrap;
  }

  &.hide .name {
    text-decoration: line-through;
  }

  &:is(.fade, .hide) .label {
    color: var(--brand-primary);
    font-weight: var(--font-weight-headings-heavy);
  }
}

/* Room for the bold of a picked row, so picking one never widens the menu. */
.name {
  display: inline-flex;
  flex-direction: column;

  &::after {
    content: attr(data-label);
    block-size: 0;
    overflow: hidden;
    font-weight: var(--font-weight-headings-heavy);
    visibility: hidden;
  }
}

.slot {
  inline-size: var(--size-menu-fade-hide);
}

.option :is(.toggle, .whole) {
  &::after {
    display: none;
  }

  & :global(.icon) {
    color: var(--color-menu-header);
  }

  &[aria-pressed='true'] :global(.icon) {
    color: var(--brand-primary);
  }
}

/* As tall as a row with a line of text, though it holds only an icon. */
.option .toggle {
  block-size: calc(var(--font-size-menu) * var(--line-height-base) + var(--space-menu-row-block) * 2);
  justify-content: center;
  inline-size: var(--size-menu-fade-hide);
  padding-inline: 0;
}

[aria-disabled='true'] {
  opacity: var(--opacity-action-disabled);
  cursor: default;
}
</style>
