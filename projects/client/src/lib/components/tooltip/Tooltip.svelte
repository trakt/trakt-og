<!--
  og's tooltip: a `TooltipBox` (dark, a hairline border and an arrow) on a `hint` popover anchored to its trigger.
  The trigger snippet gets the props to spread onto the element the tooltip describes:
    <Tooltip text="Add to watched history" placement="bottom">
      {#snippet trigger(tooltip)}
        <button type="button" aria-label="Add to watched history" {...tooltip}>...</button>
      {/snippet}
    </Tooltip>
  It shows while the mouse is over the trigger (or the tooltip) and while the trigger has keyboard focus, and Esc,
  blur or the mouse leaving hides it. It never opens on touch, unless it `toggles`: a chart mark's tooltip also opens
  and shuts on a click or tap. Without room on its side, off the screen or over its trigger, it flips to the other side.
  Above or below, one that runs past either edge of the page (or under its scrollbar) slides back along it, its arrow
  still pointing at the trigger.
  Two bodies, one of them per tooltip:
  - `text`: centered and balanced, breaking lines at `\n`.
  - `children`: anything else, like the library card or a chart's `ChartTip`. It's centered unless it aligns itself.
  A component that takes a tooltip from its caller and hands it on passes `content`, which is either.
  Flipped above or below, the box mirrors its sections (`TooltipBox`'s `flipped`), so its bands stay away from the
  arrow.
  `under` lines it up with another anchor instead of the trigger, at that anchor's full width: a summary button's
  tooltip sits right under the whole button, its side tiles included. `at` lines it up with another anchor at its own
  width: a chart column's tooltip over the column's highest point instead of the column's top.
  Left without any, no tooltip renders. The trigger keeps its own accessible name: the tooltip only describes it, and
  not even that when it just repeats the name ("Edit note" on an "Edit note" button).
  The tooltip itself renders on the first hover or focus, like Bootstrap's, so a page of cards doesn't ship one hidden
  popover per icon. Until then a `text` tooltip describes its trigger with `aria-description`, and a `children` one
  starts describing it (`aria-describedby`) once it's there.
-->
<script lang="ts">
import type { Snippet } from 'svelte';
import { type Attachment, createAttachmentKey } from 'svelte/attachments';
import { anchorNames } from './anchorNames.ts';
import { repeatsName } from './repeatsName.ts';
import type { TooltipContent } from './TooltipContent.ts';
import { tooltipFlip } from './tooltipFlip.ts';
import { type TooltipNudge, tooltipNudge } from './tooltipNudge.ts';
import { tryShowPopover } from './tryShowPopover.ts';
import type { TooltipPlacement } from './TooltipPlacement.ts';
import TooltipBox from './TooltipBox.svelte';
import { type TooltipEvent, type TooltipState, tooltipState } from './tooltipState.ts';

type TriggerProps = {
  'aria-description'?: string;
  'aria-describedby'?: string;
  [key: symbol]: Attachment<HTMLElement>;
};

interface Props {
  trigger: Snippet<[TriggerProps]>;
  text?: string;
  children?: Snippet;
  content?: TooltipContent;
  /** Which side of the trigger it shows on. Bootstrap's default is top. */
  placement?: TooltipPlacement;
  /** A click or tap opens and shuts it too, for chart marks, which touch can't hover. */
  toggles?: boolean;
  /** The anchor name it lines up with, at its full width, in place of the trigger's. */
  under?: string;
  /** The anchor name it lines up with, at its own width, in place of the trigger's: a point inside the trigger. */
  at?: string;
}

const { trigger, text, children, content, placement = 'top', toggles = false, under, at }: Props = $props();
const id = $props.id();

let status = $state<TooltipState>({ hovered: false, focused: false, pinned: false, dismissed: false, open: false });
let anchor = $state<HTMLElement>();
let tip = $state<HTMLElement>();
let side = $state<TooltipPlacement>();
let nudge = $state<TooltipNudge>();
let repeats = $state(false);
const shown = $derived(side ?? placement);
/** Turned over to the other side above or below: its sections mirror. Left and right keep their order. */
const flipped = $derived(side === 'top' || side === 'bottom');
// Bumped to try showing again, the frame after the browser refused.
let retry = $state(0);
/** Opened once, so it's rendered: it stays, so its fade out plays when it shuts. */
let seen = $state(false);

const send = (event: TooltipEvent) => {
  status = tooltipState(status, event);
  if (status.open) seen = true;
};

/** Long enough to cross the gap from the trigger to the tooltip, which the pointer passes through to what's under it. */
const LEAVE_GRACE_MS = 120;
let leaving: ReturnType<typeof setTimeout> | undefined;
const stay = () => clearTimeout(leaving);
const leaveSoon = () => {
  stay();
  leaving = setTimeout(() => send('leave'), LEAVE_GRACE_MS);
};
$effect(() => stay);
const inside = (element: Element | undefined, target: EventTarget | null) =>
  target instanceof Node && Boolean(element?.contains(target));

const attach: Attachment<HTMLElement> = (node) => {
  anchor = node;
  // Beside any anchor the trigger already is, like a rating popover's: replacing it would leave that popover unplaced.
  const name = `--tooltip-${id}`;
  node.style.setProperty('anchor-name', anchorNames(node.style.getPropertyValue('anchor-name'), { add: name }));

  const enter = (event: PointerEvent) => {
    stay();
    if (event.pointerType !== 'touch') send('enter');
  };
  // Moving onto the tooltip itself, straight away or within the grace, keeps it open.
  const leave = (event: PointerEvent) => {
    if (!inside(tip, event.relatedTarget)) leaveSoon();
  };
  // Only keyboard focus: a click or a tap focuses a button too, and shouldn't pop a tooltip.
  const focus = (event: FocusEvent) => {
    if (event.target instanceof Element && event.target.matches(':focus-visible')) send('focus');
  };
  // Removing a focused trigger (a spoiler that reveals itself) fires this while Svelte is tearing the DOM down, where
  // state can't change, so the update waits a microtask.
  const blur = (event: FocusEvent) => {
    if (!inside(node, event.relatedTarget)) queueMicrotask(() => send('blur'));
  };

  const click = () => {
    if (toggles) send(status.open ? 'dismiss' : 'focus');
  };
  node.addEventListener('click', click);
  node.addEventListener('pointerenter', enter);
  node.addEventListener('pointerleave', leave);
  node.addEventListener('focusin', focus);
  node.addEventListener('focusout', blur);
  return () => {
    node.removeEventListener('click', click);
    node.removeEventListener('pointerenter', enter);
    node.removeEventListener('pointerleave', leave);
    node.removeEventListener('focusin', focus);
    node.removeEventListener('focusout', blur);
    const rest = anchorNames(node.style.getPropertyValue('anchor-name'), { remove: name });
    if (rest) node.style.setProperty('anchor-name', rest);
    else node.style.removeProperty('anchor-name');
    anchor = undefined;
  };
};

const words = $derived(text ?? (typeof content === 'string' ? content : undefined));
const markup = $derived(children ?? (typeof content === 'function' ? content : undefined));

const key = createAttachmentKey();
const hasTip = $derived(Boolean(words) || Boolean(markup));
const triggerProps = $derived<TriggerProps>(
  hasTip
    ? {
        'aria-description': markup || repeats ? undefined : words,
        'aria-describedby': markup && seen && !repeats ? `tooltip-${id}` : undefined,
        [key]: attach,
      }
    : {},
);

// The trigger's name as a screen reader builds it: its label, else its text and its icons' and images' labels.
const nameOf = (node: HTMLElement) =>
  node.getAttribute('aria-label') ??
  node.getAttribute('alt') ??
  [
    node.textContent ?? '',
    ...[...node.querySelectorAll('[aria-label], img[alt]')].map(
      (child) => child.getAttribute('aria-label') ?? child.getAttribute('alt') ?? '',
    ),
  ].join(' ');

$effect(() => {
  const said = markup ? tip?.textContent : words;
  if (!anchor || typeof said !== 'string') return;
  repeats = repeatsName(nameOf(anchor), said);
});

// Held back (a picker showing the same thing), it forgets its hover and focus, so it starts fresh when it's back.
$effect(() => {
  if (!hasTip) status = { hovered: false, focused: false, pinned: false, dismissed: false, open: false };
});

// It opens on its preferred side, then flips once if it runs off the screen there, and above or below, slides back
// inside the page's edges. Shut, by us or by the browser, it goes back, so the next opening measures from where it
// starts. Focused as a popover it opened closes, it waits a frame for that to finish.
$effect(() => {
  void retry;
  if (!tip || !anchor) return;
  if (!status.open) {
    tip.hidePopover();
    side = undefined;
    nudge = undefined;
    return;
  }
  if (tip.matches(':popover-open')) return;
  if (!tryShowPopover(tip, anchor)) {
    requestAnimationFrame(() => retry++);
    return;
  }
  const trigger = under || at ? undefined : anchor.getBoundingClientRect();
  const viewport = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const turned = tooltipFlip({ placement, box: tip.getBoundingClientRect(), anchor: trigger, viewport });
  if (turned !== placement) side = turned;

  const box = tip.firstElementChild;
  if (placement === 'left' || placement === 'right' || !box) return;
  const { shift, arrow } = tooltipNudge({ box: box.getBoundingClientRect(), anchor: trigger, viewport });
  // The arrow sits inside the box's border.
  nudge = { shift, arrow: arrow === undefined ? undefined : arrow - box.clientLeft };
});

// `hint` popovers close on Esc by themselves. Browsers without `hint` treat it as `manual`, so listen too.
$effect(() => {
  if (!status.open) return;
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') send('dismiss');
  };
  document.addEventListener('keydown', escape);
  return () => document.removeEventListener('keydown', escape);
});

// The browser light-dismissed it (Esc, a click elsewhere): stay shut until the next hover or focus.
const closed = (event: ToggleEvent & { currentTarget: HTMLElement }) => {
  if (status.open && !event.currentTarget.matches(':popover-open')) send('dismiss');
};

// Back to the trigger crosses the same gap, so it waits the same grace.
const leaveTip = (event: PointerEvent) => {
  if (!inside(anchor, event.relatedTarget)) leaveSoon();
};
</script>

<!--
  Spans, so a tooltip can sit inside a paragraph (comment text) without breaking it, and no whitespace after the
  trigger, which would show up as a space in running text.
-->
{@render trigger(triggerProps)}{#if hasTip && seen}
  <span
  bind:this={tip}
  id="tooltip-{id}"
  class={['tooltip', shown, { under }]}
  popover="hint"
  role="tooltip"
  style:position-anchor={under ?? at ?? `--tooltip-${id}`}
  style:translate={nudge?.shift ? `${nudge.shift}px 0` : undefined}
  style:--tooltip-arrow-at={nudge?.arrow === undefined ? undefined : `${nudge.arrow}px`}
  ontoggle={closed}
  onpointerenter={stay}
  onpointerleave={leaveTip}
>
    <TooltipBox side={shown} {flipped}>
      {#if markup}
        {@render markup()}
      {:else}
        <span class="text">{words}</span>
      {/if}
    </TooltipBox>
  </span>
{/if}

<style>
/*
  The popover runs from the trigger's edge to the far side of the box, and the box's arrow sits in that padding, 3px off
  the trigger like Bootstrap's. Only the box takes the pointer: the padding passes it through to what's under it (an
  on-deck card's progress bar under its quick icons), and the leave grace carries the pointer across it to the box.
*/
.tooltip {
  --edge: calc(var(--tooltip-arrow) + 1px + var(--tooltip-offset));
  position: fixed;
  pointer-events: none;

  & > :global(.tooltip-box) {
    pointer-events: auto;
  }
  inset: auto;
  inline-size: max-content;
  margin: 0;
  padding: 0;
  overflow: visible;
  border: 0;
  background: none;
  transition: opacity var(--transition-tooltip), display var(--transition-tooltip) allow-discrete,
    overlay var(--transition-tooltip) allow-discrete;

  @starting-style {
    opacity: 0;
  }

  &:not(:popover-open) {
    opacity: 0;
  }
}

/* As wide as what it's under, the box filling it. */
.under {
  inline-size: anchor-size(inline);

  & > :global(.tooltip-box) {
    max-inline-size: none;
  }
}

/* OG joined tooltip lines with <br>. */
.text {
  white-space: pre-line;
}

.top {
  position-area: block-start center;
  padding-block-end: var(--edge);
}

.bottom {
  position-area: block-end center;
  padding-block-start: var(--edge);
}

.left {
  position-area: center inline-start;
  padding-inline-end: var(--edge);
}

.right {
  position-area: center inline-end;
  padding-inline-start: var(--edge);
}

@media (prefers-reduced-motion: reduce) {
  .tooltip {
    transition: none;
  }
}
</style>
