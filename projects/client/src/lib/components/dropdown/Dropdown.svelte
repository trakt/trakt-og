<!--
  OG's dropdown: a default button with a caret, and a menu that drops from its bottom-left corner (Popover API).
  Click, Enter or Space opens it and focus moves to the first item. Esc or a click outside closes it and puts
  focus back on the button, and picking an item closes it too. A menu taller than the room on its side scrolls.
    <Dropdown>
      {#snippet trigger()}Watched Date{/snippet}
      <ul>
        <li><a href="..." aria-current="true">Watched Date</a></li>
        <li><a href="...">Title</a></li>
      </ul>
      <hr />
    </Dropdown>
  Rows are ul > li > a (or button), and a DropdownFlyout row opens more rows beside it. `aria-current` marks the
  picked one in bold red with a check on the right, as does `aria-pressed="true"` on a toggle row. <hr> divides,
  and an li.header labels a group ("TYPES"). Every filter or sort dropdown names what it picks with `section`, shown
  muted before the value ("Media: All", "Sort: Watched Date"); when the picked row sits under a header, pass that
  header instead ("Reactions: All"). An <em> in the trigger or a row is OG's gray note ("(Pending)"), and a span.tag
  is the advanced filters' gray tag at the row's end ("216"), and after the value on the trigger when the picked row
  has one.
  `variant="circle"` is the round translucent icon button with no caret that OG put after a profile name.
  `variant="icon"` is a toolbar icon tool with a caret, like the filter eye: a square that fills on hover. Give it a
  `tooltip` too, as OG titled its icon tools.
  `variant="title"` is a page title that picks the page, like the calendar's: pass an `.eyebrow` ("My") and a `.name`
  ("Shows & Movies") as the trigger, and the caret sits right after the name. `block` stretches the trigger to its
  container, with the caret at the far end.
  In a dialog the menu is pinned under the measured trigger instead of anchored to it: Safari misplaces an anchored
  menu there once the page has scrolled.
-->
<script lang="ts">
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import checkThick from '#lib/icons/trakt/check-thick.svg?url';
import type { Snippet } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import Caret from './Caret.svelte';
import { menuPlacement } from './menuPlacement.ts';

interface Props {
  trigger: Snippet;
  children: Snippet;
  /** Names the trigger when its content doesn't (an icon-only button). */
  label?: string;
  /** A tooltip over the trigger, like OG's `title` on the filter eye. */
  tooltip?: string;
  /** The header the picked row sits under, named before the trigger's text. */
  section?: string;
  /** A joined SortDirection follows: square off the end corners. */
  joined?: boolean;
  /** Fill the container's width, the caret at the far end (a sidebar's full-width fields). */
  block?: boolean;
  /** A checklist: picking a row keeps the menu open, and opening it focuses its search field first. */
  multiple?: boolean;
  variant?: 'default' | 'circle' | 'icon' | 'title';
}

const {
  trigger: triggerContent,
  children,
  label,
  tooltip,
  section,
  joined = false,
  block = false,
  multiple = false,
  variant = 'default',
}: Props = $props();
const id = $props.id();
let pinned = $state<{ top: number; left: number; maxHeight?: number }>();
// Unmeasured while it opens: see-through for that one frame (still focusable), as it has no height until it shows.
let room = $state<{ side: 'top' | 'bottom'; height: number } | 'measuring'>();

const focusFirstItem = (event: ToggleEvent & { currentTarget: HTMLElement }) => {
  if (event.newState !== 'open') return;
  const menu = event.currentTarget;
  const field = multiple ? menu.querySelector<HTMLElement>('input') : null;
  (field ?? menu.querySelector<HTMLElement>('a, button'))?.focus({ preventScroll: true });
};

// Placed before it shows so it never flashes at Safari's spot, then again with its real size, and as the dialog scrolls.
const pinInDialog: Attachment<HTMLElement> = (dropdown) => {
  const dialog = dropdown.closest('dialog');
  const button = dropdown.querySelector<HTMLElement>(':scope > button');
  const menu = dropdown.querySelector<HTMLElement>(':scope > [popover="auto"]');
  if (!dialog || !button || !menu) return;
  const place = (event: Event) => {
    const opening = event instanceof ToggleEvent ? event.newState === 'open' : menu.matches(':popover-open');
    if (!opening) {
      pinned = undefined;
      return;
    }
    pinned = menuPlacement({
      trigger: button.getBoundingClientRect(),
      // Its full height, even while a maxHeight cuts it short.
      menu: { width: menu.offsetWidth, height: menu.scrollHeight + menu.offsetHeight - menu.clientHeight },
      viewport: { width: innerWidth, height: innerHeight },
      offset: parseFloat(getComputedStyle(menu).getPropertyValue('--space-menu-offset')) || 0,
    });
  };
  menu.addEventListener('beforetoggle', place);
  menu.addEventListener('toggle', place);
  dialog.addEventListener('scroll', place, { capture: true, passive: true });
  addEventListener('resize', place);
  return () => {
    menu.removeEventListener('beforetoggle', place);
    menu.removeEventListener('toggle', place);
    dialog.removeEventListener('scroll', place, { capture: true });
    removeEventListener('resize', place);
  };
};

// On the page, the side is picked once as it opens: below when it fits there, else the roomier side. Scrolling then
// only resizes it to the room on that side (eased in CSS), so it never jumps across its button mid-scroll.
const fitToRoom: Attachment<HTMLElement> = (dropdown) => {
  const button = dropdown.querySelector<HTMLElement>(':scope > button');
  const menu = dropdown.querySelector<HTMLElement>(':scope > [popover="auto"]');
  if (dropdown.closest('dialog') || !button || !menu) return;
  let frame = 0;
  const measure = (side?: 'top' | 'bottom') => {
    frame = 0;
    const { top, bottom } = button.getBoundingClientRect();
    const below = innerHeight - bottom;
    const full = menu.scrollHeight + menu.offsetHeight - menu.clientHeight;
    const picked = side ?? (full <= below || below >= top ? 'bottom' : 'top');
    room = { side: picked, height: Math.max(0, picked === 'bottom' ? below : top) };
  };
  const opening = (event: ToggleEvent) => {
    room = event.newState === 'open' ? 'measuring' : undefined;
  };
  const opened = (event: ToggleEvent) => {
    if (event.newState === 'open') measure();
  };
  const follow = () => {
    if (typeof room === 'object' && !frame) frame = requestAnimationFrame(() => typeof room === 'object' && measure(room.side));
  };
  menu.addEventListener('beforetoggle', opening);
  menu.addEventListener('toggle', opened);
  addEventListener('scroll', follow, { capture: true, passive: true });
  addEventListener('resize', follow);
  return () => {
    cancelAnimationFrame(frame);
    menu.removeEventListener('beforetoggle', opening);
    menu.removeEventListener('toggle', opened);
    removeEventListener('scroll', follow, { capture: true });
    removeEventListener('resize', follow);
  };
};

const closeOnPick = (event: MouseEvent & { currentTarget: HTMLElement }) => {
  if (multiple) return;
  // A DropdownFlyout's row opens its flyout instead.
  if (!(event.target instanceof Element) || !event.target.closest('a, button:not([aria-expanded])')) return;
  event.currentTarget.hidePopover();
};
</script>

<div class={['dropdown', { block }]} style:anchor-name="--dropdown-{id}" {@attach pinInDialog} {@attach fitToRoom}>
  <Tooltip text={tooltip}>
    {#snippet trigger(tooltipProps)}
      <button type="button" class={['trigger', variant, { joined, block }]} popovertarget="dropdown-{id}"
        aria-label={label} {...tooltipProps}>
        {#if block}
          <span class="value">{#if section}<span class="section">{section}:</span>{/if}{@render triggerContent()}</span>
        {:else}
          {#if section}<span class="section">{section}:</span>{/if}
          {@render triggerContent()}
        {/if}
        {#if variant !== 'circle'}<Caret />{/if}
      </button>
    {/snippet}
  </Tooltip>
  <div
    id="dropdown-{id}"
    class={['menu', {
      pinned: Boolean(pinned),
      measuring: room === 'measuring',
      above: typeof room === 'object' && room.side === 'top',
    }]}
    popover="auto"
    style:position-anchor="--dropdown-{id}"
    style:--menu-top={pinned && `${pinned.top}px`}
    style:--menu-left={pinned && `${pinned.left}px`}
    style:--menu-max-height={pinned?.maxHeight && `${pinned.maxHeight}px`}
    style:--menu-room={typeof room === 'object' ? `${room.height}px` : undefined}
    style:--check={`url("${checkThick}")`}
    ontoggle={focusFirstItem}
    onclick={closeOnPick}
    role="presentation"
  >
    {@render children()}
  </div>
</div>

<style>
.dropdown {
  display: inline-block;

  &.block {
    display: block;
    min-inline-size: 0;
  }
}

.trigger.block {
  inline-size: 100%;
  justify-content: space-between;

  /* The label and value share the space left of the caret, cut short when they run long. */
  & > .value {
    flex: 1;
    min-inline-size: 0;
    overflow: hidden;
    /* Room for descenders: the trigger's tight line would clip a "y" or "g" at the hidden overflow. */
    line-height: var(--line-height-dropdown-value);
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  & .section {
    margin-inline-end: var(--space-control-section);
  }
}

.trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-control-caret);
  white-space: nowrap;

  &:hover,
  .dropdown:has(.menu:popover-open) & {
    --caret-color: currentcolor;
  }

  & :global(em) {
    color: var(--color-dropdown-note);
  }
}

.section {
  margin-inline-end: calc(var(--space-control-section) - var(--space-control-caret));
  color: var(--color-control-muted);
  font-weight: normal;
}

.default {
  min-block-size: var(--control-height);
  padding: 0 calc(var(--space-control-inline) - 2px) 0 var(--space-control-inline);
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-control);
  background-color: var(--color-control-bg);
  color: var(--color-control-text);
  font-size: var(--font-size-control);
  font-weight: var(--font-weight-control);
  line-height: 1;

  transition: background-color 0.2s, border-color 0.2s;

  &:hover,
  .dropdown:has(.menu:popover-open) & {
    border-color: var(--color-control-border-hover);
    background-color: var(--color-control-hover-bg);
  }
}

.title {
  /* The eyebrow takes its own line, then the caret sits right after the name, however long the eyebrow is. */
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-base-block);
  row-gap: 0;
  min-block-size: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-frame-ink);
  line-height: 1.1;
  text-align: start;

  & :global(.eyebrow) {
    flex: 0 0 100%;
    line-height: 1;
    color: var(--color-sidebar-label);
    font-size: var(--font-size-sidebar-eyebrow);
    font-weight: var(--font-weight-menu-header);
    letter-spacing: var(--letter-spacing-sidebar-label);
    text-transform: uppercase;
  }

  /* Cut short with an ellipsis before it pushes the caret onto a line of its own. */
  & :global(.name) {
    flex: 0 1 auto;
    min-inline-size: 0;
    max-inline-size: calc(100% - var(--space-base-block) - var(--font-size-caret));
    overflow: hidden;
    font-size: var(--font-size-sidebar-title);
    font-weight: var(--font-weight-sidebar-title);
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* On the name's line, centered on its lowercase letters. */
  & :global(.caret) {
    translate: 0 2px;
  }

  &:hover,
  .dropdown:has(.menu:popover-open) & {
    --caret-color: var(--color-frame-ink);
  }
}

.joined {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

.circle {
  inline-size: 28px;
  min-block-size: 0;
  block-size: 28px;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background-color: var(--color-btn-circle-bg);
  color: var(--color-text-inverse);
  font-size: var(--font-size-btn-circle);
  line-height: 1;
  vertical-align: middle;
  transition: all 0.5s;

  &:hover,
  .dropdown:has(.menu:popover-open) & {
    background-color: var(--color-btn-circle-bg-hover);
  }
}

.icon {
  gap: var(--space-tool-caret);
  min-block-size: var(--tool-size);
  padding: 0 var(--space-tool-inline);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: inherit;
  line-height: 1;

  &:hover,
  .dropdown:has(.menu:popover-open) & {
    background-color: var(--color-tool-hover-bg);
  }
}

.menu {
  position: fixed;
  position-area: bottom span-right;
  position-try-fallbacks: flip-inline;
  inset: auto;
  min-inline-size: var(--menu-min-width);
  /* A tall menu scrolls within the room on its side of the button, easing as the page scrolls that room open. */
  max-block-size: calc(var(--menu-room, 100dvh) - var(--space-menu-offset) * 2);
  transition: max-block-size 0.2s ease-out;
  overflow-y: auto;
  margin: var(--space-menu-offset) 0 0;
  padding: var(--space-menu);
  border: 1px solid var(--color-menu-border);
  border-radius: var(--radius-menu);
  background-color: var(--color-menu-bg);
  color: var(--color-dropdown-menu-text);
  /* It inherits from where it's placed, which can be a heading. */
  font-family: var(--font-body);
  font-size: var(--font-size-menu);
  font-weight: normal;
  letter-spacing: normal;
  text-align: start;
  text-shadow: none;
  text-transform: none;
  box-shadow: var(--shadow-menu);

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}

.menu.measuring {
  opacity: 0;
  transition: none;
}

.menu.above {
  position-area: top span-right;
  margin: 0 0 var(--space-menu-offset);
}

/* While more is below the scroll, the bottom fades out. A menu that doesn't scroll has no scroll timeline, so the fade
   stays off; at the end of the scroll it lifts. */
.menu::after {
  content: '';
  position: sticky;
  inset-block-end: calc(var(--space-menu) * -1);
  display: block;
  block-size: var(--size-menu-more-fade);
  margin: calc(var(--size-menu-more-fade) * -1) calc(var(--space-menu) * -1) 0;
  background: linear-gradient(transparent, var(--color-menu-bg));
  opacity: 0;
  pointer-events: none;
  animation: menu-more linear both;
  animation-timeline: scroll(nearest);
}

@keyframes menu-more {
  0%,
  90% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
}

/* A dialog's menu, at the spot pinInDialog measured. */
.menu.pinned {
  position-area: none;
  position-try-fallbacks: none;
  inset-block-start: var(--menu-top);
  inset-inline-start: var(--menu-left);
  max-block-size: var(--menu-max-height, calc(100dvh - var(--gutter)));
  margin: 0;
  transition: none;
}

/* Pushed to a row's end in the menu, and right after the value on the trigger. */
:is(.menu, .trigger) :global(.tag) {
  flex: none;
  margin-inline-start: auto;
  padding: var(--space-menu-tag);
  border-radius: var(--radius-tag);
  background-color: var(--color-menu-tag-bg);
  color: var(--color-menu-tag);
  font-size: var(--font-size-small);
  font-weight: normal;
  line-height: var(--line-height-base);
}

.menu :global {
  & ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  & :is(a, button) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-menu-check);
    inline-size: 100%;
    min-block-size: 0;
    padding: var(--space-menu-row);
    border: 0;
    border-radius: var(--radius-menu-row);
    background: none;
    color: inherit;
    font: inherit;
    line-height: var(--line-height-base);
    text-align: start;
    text-decoration: none;
    white-space: nowrap;

    &:is(:hover, :focus-visible) {
      background-color: var(--color-menu-row-hover);
      color: var(--color-menu-row-hover-text);
      outline: none;
    }

    /* The thick Trakt check, on the right of the picked row. */
    &::after {
      content: '';
      flex: none;
      inline-size: var(--font-size-menu-check);
      block-size: var(--font-size-menu-check);
      background-color: currentcolor;
      mask: var(--check) center / contain no-repeat;
      visibility: hidden;
    }

    &:is([aria-current]:not([aria-current='false']), [aria-pressed='true']) {
      color: var(--brand-primary);
      font-weight: var(--font-weight-headings-heavy);

      &::after {
        visibility: visible;
      }
    }
  }

  & em {
    color: var(--color-dropdown-note);
  }

  & .header {
    padding: var(--space-menu-header);
    color: var(--color-menu-header);
    font-size: var(--font-size-menu-header);
    font-weight: var(--font-weight-menu-header);
    letter-spacing: var(--letter-spacing-menu-header);
    text-transform: uppercase;

    &:first-child {
      padding-block-start: var(--space-menu-offset);
    }
  }

  & hr {
    margin: var(--space-menu) calc(var(--space-menu) * -1);
    border: 0;
    border-block-start: 1px solid var(--color-menu-border);
  }
}
</style>
