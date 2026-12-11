<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import type { Snippet } from 'svelte';

  interface Props {
    trigger: Snippet;
    children: Snippet;
    /** Names the trigger when its content doesn't (an icon-only button). */
  label?: string;
  /** Brings its own panel (the watching card): no menu chrome, and the body is only there while it's open. */
  card?: boolean;
  /** Keeps it open when the mouse leaves, for a view someone works in (the profile menu's settings). */
  pinned?: boolean;
  /** Runs as it closes. */
  onclose?: () => void;
  }

  const { trigger, children, label, card = false, pinned = false, onclose }: Props = $props();
  const id = $props.id();
  let menu = $state<HTMLElement>();
  let open = $state(false);
  // A card's body ticks (the watching card's clock), so it goes away when the menu closes, unlike a menu's rows.
  const body = $derived(!card || open);

  const CLOSE_DELAY_MS = 300;

  // Mouse hover opens the menu like OG. Touch skips it, so a tap toggles the popover once instead of twice.
  // Leaving waits a beat before closing, so a pointer that strays off the path to a row doesn't lose the menu.
  const openOnHover = (root: HTMLElement) => {
    let closing: ReturnType<typeof setTimeout> | undefined;
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(closing);
      menu?.togglePopover(true);
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || pinned) return;
      closing = setTimeout(() => menu?.togglePopover(false), CLOSE_DELAY_MS);
    };
    root.addEventListener('pointerenter', enter);
    root.addEventListener('pointerleave', leave);
    return () => {
      clearTimeout(closing);
      root.removeEventListener('pointerenter', enter);
      root.removeEventListener('pointerleave', leave);
    };
  };

  export function close() {
    menu?.hidePopover();
  }

  // Client-side navigation keeps the page, so close the menu once a link in it has done its job.
  afterNavigate(({ shallow, type }) => {
    if (shallow && type === 'goto') return;

    return menu?.hidePopover();
  });
</script>

<!--
  A header dropdown: a trigger button and a popover menu under it, in the shared dropdown's card look (rounded,
  bordered, rows that soften on hover). Like OG it opens on mouse hover. Click, tap, Enter and Space open it too
  (show, not toggle, so the click after a hover doesn't shut it), and Esc, a click outside or the mouse leaving
  closes it (Popover API). `pinned` takes the mouse leaving out, so only Esc or a click outside closes it. The menu hangs from the trigger's end edge, or its start edge when there's no room
  (the profile menu), and the header styles the trigger's open look.
  Rows are ul > li > a (or button), each led by a fixed-width icon, with <hr> as the divider and a `.heading` paragraph
  over a section. A `card` holds one panel of its own instead of rows, there only while it's open. `aria-current` marks the page you're on in bold white on red, and a `.small` row scales down a glyph
  wider than the rest (`.large` scales up a slimmer one).
-->

<div
  class="header-menu"
  style:anchor-name="--menu-{id}"
  {@attach openOnHover}
>
  <button
    type="button"
    class="trigger"
    popovertarget="menu-{id}"
    popovertargetaction="show"
    aria-label={label}
  >{@render trigger()}</button>

  <div
    bind:this={menu}
    id="menu-{id}"
    class={['menu', { card }]}
    popover="auto"
    style:position-anchor="--menu-{id}"
    onbeforetoggle={(event) => {
      open = event.newState === 'open';
      if (!open) onclose?.();
    }}
  ><div class="rows">{#if body}{@render children()}{/if}</div></div>
</div>

<style>
  .header-menu {
    position: relative;
  }

  .trigger {
    display: flex;
    align-items: center;
    min-block-size: 0;
    border: 0;
    background: none;
    color: var(--color-header-text);
    font: inherit;
    text-shadow: var(--text-shadow-headings);
    transition: background-color 0.25s, box-shadow 0.25s, color 0.25s;
  }

  /* As wide as its longest row, and never narrower than the trigger. */
  .menu {
    position: fixed;
    position-area: bottom span-left;
    position-try-fallbacks: flip-inline;
    inset: auto;
    inline-size: max-content;
    min-inline-size: anchor-size(inline);
    overflow: visible;
    margin: var(--header-menu-gap) 0 0;
    padding: 0;
    border: 1px solid var(--color-menu-border);
    border-radius: var(--radius-menu);
    background-color: var(--color-menu-bg);
    color: var(--color-dropdown-menu-text);
    font-family: var(--font-body);
    font-size: var(--font-size-menu);
    font-weight: normal;
    text-align: start;
    box-shadow: var(--shadow-menu);

    /* Bridges the gap above the menu across its full width, so the pointer crossing it doesn't count as leaving. */
    &::before {
      content: '';
      position: absolute;
      inset-block-end: 100%;
      inset-inline: 0;
      block-size: var(--header-menu-gap);
    }
  }

  .menu.card {
    border: 0;
    background: none;
    box-shadow: none;
  }

  /* The rows scroll inside the menu, under the header. */
  .rows {
    max-block-size: calc(100dvh - var(--header-height) - var(--header-menu-gap));
    overflow-y: auto;
    padding: var(--space-menu);
    border-radius: inherit;

    .card & {
      padding: 0;
      overflow: visible;
    }
  }

  /* A Dropdown in a row (the settings' choices) keeps its own trigger and rows. */
  .menu:where(:not(.card)) :global {
    & ul:not(.dropdown *) {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    & :is(a, button):not(.dropdown *) {
      display: flex;
      align-items: center;
      justify-content: start;
      gap: var(--space-menu-icon);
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
      transition: background-color 0.25s, color 0.25s;

      &:is(:hover, :focus-visible) {
        background-color: var(--color-menu-row-hover);
        color: var(--color-menu-row-hover-text);
        outline: none;
      }

      /* The page you're on: white on red, hovered or not. */
      &[aria-current]:not([aria-current="false"]) {
        background-color: var(--brand-primary);
        color: var(--color-text-inverse);
        font-weight: var(--font-weight-headings-heavy);
      }
    }

    & hr {
      margin: var(--space-menu) calc(var(--space-menu) * -1);
      border: 0;
      border-block-start: 1px solid var(--color-menu-border);
    }

    & .heading {
      margin: 0;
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

    & .small .icon {
      scale: var(--header-help-icon-small);
    }

    & .large .icon {
      scale: var(--header-menu-icon-large);
    }
  }
</style>
