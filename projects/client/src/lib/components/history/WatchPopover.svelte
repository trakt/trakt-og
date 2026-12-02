<script lang="ts">
import { type Snippet, tick } from 'svelte';
import plus from '#lib/icons/solid/circle-plus.svg?raw';
import disc from '#lib/icons/solid/compact-disc.svg?raw';
import calendar from '#lib/icons/regular/calendar-lines.svg?raw';
import clock from '#lib/icons/regular/clock.svg?raw';
import play from '#lib/icons/regular/play.svg?raw';
import trash from '#lib/icons/regular/trash-xmark.svg?raw';
import xmark from '#lib/icons/solid/xmark.svg?raw';
import question from '#lib/icons/solid/question.svg?raw';
import check from '#lib/icons/trakt/check-thick.svg?raw';
import PromptDateForm from '#lib/components/prompt/PromptDateForm.svelte';
import PromptPopover from '#lib/components/prompt/PromptPopover.svelte';
import PromptRow from '#lib/components/prompt/PromptRow.svelte';
import PromptCheckRow from '#lib/components/prompt/PromptCheckRow.svelte';
import DialogNotice from '#lib/components/dialog/DialogNotice.svelte';
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import type { TooltipContent } from '#lib/components/tooltip/TooltipContent.ts';
import SummaryAction from '#lib/components/summary/SummaryAction.svelte';
import SummaryActionTile from '#lib/components/summary/SummaryActionTile.svelte';
import Spinner from '#lib/components/loading/Spinner.svelte';
import type { DatePreferences } from '#lib/settings/DatePreferences.ts';
import { watchDateInput } from '#lib/components/history/watchDateInput.ts';
import { watchDateInstant } from '#lib/components/history/watchDateInstant.ts';
import { countLabel } from '#lib/utils/countLabel.ts';
import { longPress } from '#lib/utils/longPress.ts';

type Mode = 'date' | 'remove' | 'partial';
/** What a summary button shows (`SummaryAction`'s icon, text, percent and detail). */
interface SummaryContent {
  icon: string;
  iconShift?: string;
  text: string;
  percent?: string;
  detail?: Snippet | string;
  footer?: Snippet;
  tooltip?: TooltipContent;
}
interface Props {
  label: string;
  variant?: 'summary' | 'card';
  fill?: number;
  selected?: boolean;
  busy?: boolean;
  plural?: boolean;
  small?: boolean;
  datePreferences: DatePreferences;
  /** The poster icon's content. */
  trigger?: Snippet;
  summary?: SummaryContent;
  /** Summary only: a `SummaryActionMenu` under the +. */
  more?: Snippet;
  onopen: (force: boolean) => Promise<Mode | null>;
  onwatch: (at: string | null, force: boolean, upTo: boolean) => void;
  /** An episode with unwatched ones before it: the "Up to here" side of the switch, which adds them all. */
  upTo?: { count: number; range: string; skipped: number };
  onremaining: () => Promise<boolean>;
  oninvalid: () => void;
  /** Cards only: a "Watching now" choice that opens the check-in modal. */
  oncheckin?: () => void;
  onremovePlay?: () => void;
  tooltip?: TooltipContent;
  /** Why adding is off ("Not released yet"): the control stays, disabled, with this as its tooltip. */
  locked?: string;
  collection?: boolean;
  /** False takes away every way to add (the +, long press, "Add remaining"), leaving remove and metadata. */
  adding?: boolean;
  /** Under the remove prompt's title. */
  removeNote?: string;
  hasMetadata?: boolean;
  metadata?: Snippet<[() => void, boolean]>;
}
const {
  label,
  variant = 'card',
  fill = 0,
  selected = fill > 0,
  busy = false,
  plural = false,
  small = false,
  datePreferences,
  trigger: content,
  summary,
  more,
  onopen,
  onwatch,
  upTo,
  onremaining,
  oninvalid,
  oncheckin,
  onremovePlay,
  tooltip,
  locked,
  collection = false,
  adding = true,
  removeNote,
  hasMetadata = false,
  metadata,
}: Props = $props();
const id = $props.id();
let button = $state<HTMLElement>();
let side = $state<HTMLButtonElement>();
let popover = $state<HTMLDivElement>();
let field = $state<HTMLInputElement>();
let expanded = $state(false);
let mode = $state<Mode>('date');
let editingMetadata = $state(false);
let savingMetadata = $state(false);
let force = $state(false);
let other = $state(false);
let including = $state(false);
let value = $state('');
let maximum = $state('');
let returnTo = $state<HTMLElement>();
// A bulk watch asks here before writing (`confirm`), in the same prompt as the dates.
let confirmation = $state<{ question: string; episodes: string; name: string } | null>(null);
let answer: ((yes: boolean) => void) | undefined;
const offerUpTo = $derived(Boolean(upTo) && !collection && mode === 'date' && !confirmation && !editingMetadata);
const many = $derived(offerUpTo && including);
// `upTo.count` ends with the picked episode itself.
const earlier = $derived((upTo?.count ?? 1) - 1);
const title = $derived(
  confirmation
    ? confirmation.question
    : editingMetadata
    ? 'Any optional metadata?'
    : mode === 'date'
    ? collection ? 'When did you add this to library?' : many ? 'When did you watch these?' : 'When did you watch this?'
    : mode === 'remove'
    ? collection ? 'Remove from library?' : 'Remove from history?'
    : 'What would you like to do?',
);
// Not added yet, the + always asks for a date, where the button itself may add right away with the default.
const addLabel = $derived(
  collection
    ? selected ? 'Add to library' : 'Pick a library date'
    : selected
    ? plural ? 'Add more plays' : 'Add another play'
    : 'Pick a watched date',
);
const instant = $derived(value ? watchDateInstant(value, datePreferences.timeZone) : null);

async function open(add: boolean) {
  if (busy || locked) return;
  const next = await onopen(add);
  if (!next) return;
  mode = next;
  force = add;
  other = false;
  including = false;
  editingMetadata = false;
  savingMetadata = false;
  returnTo = add && side ? side : button;
  popover?.showPopover();
}
function toggle(event: ToggleEvent) {
  expanded = event.newState === 'open';
  if (expanded) firstChoice()?.focus();
  else {
    // Closed without an answer (Esc, a click outside, the close button) counts as no.
    reply(false);
    confirmation = null;
    returnTo?.focus({ preventScroll: true });
  }
}

/**
 * Asks before a show or season marks more than one episode watched, in this control's own prompt. Resolves whether to
 * go ahead.
 */
export function confirm({ count, title: name }: { count: number; title: string }): Promise<boolean> {
  reply(false);
  const episodes = countLabel(count, 'episode');
  confirmation = { question: `Mark ${episodes} watched?`, episodes, name };
  editingMetadata = false;
  other = false;
  returnTo = button;
  const asked = new Promise<boolean>((resolve) => (answer = resolve));
  if (!popover?.matches(':popover-open')) popover?.showPopover();
  else void tick().then(() => firstChoice()?.focus());
  return asked;
}

function reply(yes: boolean) {
  const done = answer;
  answer = undefined;
  if (yes) popover?.hidePopover();
  done?.(yes);
}
/** The prompt's first choice, past its close button. */
const firstChoice = () => popover?.querySelector<HTMLElement>('.body :is(button, select)');
function choose(at: string | null) {
  if (busy) return;
  popover?.hidePopover();
  onwatch(at, force, many);
}
function otherDate() {
  const now = new Date();
  maximum = watchDateInput(now, datePreferences.timeZone);
  value = maximum;
  other = true;
}
$effect(() => {
  if (other) field?.focus();
  if (editingMetadata) popover?.querySelector<HTMLSelectElement>('select')?.focus();
});
function submit(event: SubmitEvent) {
  event.preventDefault();
  if (!instant || value > maximum || !field?.validity.valid) {
    oninvalid();
    return;
  }
  choose(instant);
}
async function remaining() {
  if (await onremaining()) {
    popover?.hidePopover();
    return;
  }
  mode = 'date';
  force = false;
  await tick();
  firstChoice()?.focus();
}
function editMetadata(save: boolean) {
  savingMetadata = save;
  editingMetadata = true;
}
async function finishMetadata() {
  editingMetadata = false;
  if (savingMetadata) popover?.hidePopover();
  else {
    await tick();
    firstChoice()?.focus();
  }
}
const press = longPress({
  expanded: () => expanded,
  popover: () => popover,
  holds: () => adding,
  onhold: () => void open(true),
  onclick: () => void open(false),
});
</script>

{#snippet tiles()}
  <!-- Nothing to add while it's locked (not out yet), so the + goes. -->
  {#if adding && !locked}
    <SummaryActionTile bind:element={side} icon={plus} label={addLabel} aria-controls="watch-{id}"
  aria-haspopup="dialog" aria-expanded={expanded} aria-disabled={busy || Boolean(locked)} onclick={() => open(true)} />
  {/if}
  {@render more?.()}
{/snippet}
{#if variant === 'summary' && summary}
  <div class="watch-control summary" style:anchor-name="--watch-{id}" aria-busy={busy}>
  <SummaryAction bind:element={button} color={collection ? 'var(--brand-quaternary)' : 'var(--brand-tertiary)'}
    icon={summary.icon} iconShift={summary.iconShift} text={summary.text} percent={summary.percent} detail={summary.detail} footer={summary.footer}
    tooltip={locked ?? summary.tooltip} tooltipPlacement={locked ? 'right' : undefined} locked={Boolean(locked)}
    {selected}
    busy={busy ? collection ? 'Saving collection' : 'Saving watched history' : undefined}
    aria-label={label} aria-controls="watch-{id}" aria-haspopup="dialog" aria-expanded={expanded}
    aria-disabled={busy || Boolean(locked)} onclick={press.click} onpointerdown={press.down} onpointerup={press.release}
    onpointercancel={press.release} onpointerleave={press.release} tiles={(adding && !locked) || more ? tiles : undefined} />
</div>
{:else}
<div class={['watch-control', variant, { small, collection, selected, locked }]} style:--watch-fill={fill}
  style:--watch-color={collection ? 'var(--brand-quaternary)' : 'var(--brand-tertiary)'}
  style:anchor-name="--watch-{id}" aria-busy={busy}>
  <Tooltip content={locked ?? tooltip} placement="bottom">
    {#snippet trigger(tip)}
      <button bind:this={button} type="button" class="watch-trigger" aria-label={label}
        aria-controls="watch-{id}" aria-haspopup="dialog" aria-expanded={expanded} aria-disabled={busy || Boolean(locked)}
        onclick={press.click} onpointerdown={press.down} onpointerup={press.release} onpointercancel={press.release}
        onpointerleave={press.release} {...tip}>
        <span class="base"></span>{@render content?.()}
      </button>
    {/snippet}
  </Tooltip>
  {#if busy}<span class="busy"><Spinner label={collection ? "Saving collection" : "Saving watched history"} /></span>{/if}
</div>
{/if}
{#snippet bulkNotice()}
  This adds <strong>{confirmation?.episodes}</strong> of {confirmation?.name} to your history.
{/snippet}
<PromptPopover id="watch-{id}" anchor="--watch-{id}" {title} tone={collection ? 'collected' : 'watched'}
  note={!confirmation && mode === 'remove' && !editingMetadata ? removeNote : undefined}
  notice={confirmation ? bulkNotice : undefined}
  size={editingMetadata ? 'wide' : 'default'} bind:element={popover} ontoggle={toggle}>
  {#if confirmation}
    <PromptRow svg={check} onclick={() => reply(true)}>Yes, mark them watched</PromptRow>
    <PromptRow svg={xmark} onclick={() => popover?.hidePopover()}>Cancel</PromptRow>
  {:else if editingMetadata && metadata}
    {@render metadata(finishMetadata, savingMetadata)}
  {:else if mode === 'date'}
    {#if offerUpTo}
      <!-- The notice sits under the box, so ticking it doesn't move the box away from the pointer. -->
      <PromptCheckRow bind:checked={including}>Include <strong>{earlier.toLocaleString('en-US')}</strong> unwatched
        {earlier === 1 ? 'episode' : 'episodes'} before it</PromptCheckRow>
      {#if many}
        <div class="up-to-notice"><DialogNotice>Adds <strong>{countLabel(upTo?.count ?? 0, 'episode')}</strong>: {upTo?.range}.{#if upTo?.skipped}<br />{countLabel(upTo.skipped, 'watched episode')} {upTo.skipped === 1 ? 'is' : 'are'} skipped.{/if}</DialogNotice></div>
      {/if}
      <hr />
    {/if}
    {#if other}
      <PromptDateForm id="watch-date-{id}" label="{collection ? 'Collected' : 'Watched'} date and time" bind:value
        bind:field max={maximum}
        saveLabel={collection ? 'Save collected date' : 'Save watched date'} onsubmit={submit}
        oncancel={async () => { other = false; await tick(); firstChoice()?.focus(); }} />
    {:else}
      {#if oncheckin && !collection && !many}
        <PromptRow svg={play} aria-haspopup="dialog" onclick={() => { popover?.hidePopover(); oncheckin(); }}>Watching now</PromptRow>
      {/if}
      <PromptRow svg={check} onclick={() => choose('now')}>{collection ? 'Right now' : 'Just finished'}</PromptRow>
      <PromptRow svg={calendar} onclick={() => choose('released')}>{many ? 'Release dates' : 'Release date'}</PromptRow>
      <PromptRow svg={question} onclick={() => choose('unknown')}>Unknown date</PromptRow>
      <hr />
      <PromptRow svg={clock} onclick={otherDate}>Other date…</PromptRow>
      {#if collection && metadata}
        <PromptRow svg={disc} detail={hasMetadata ? 'Added' : undefined} onclick={() => editMetadata(false)}>Add metadata</PromptRow>
      {/if}
    {/if}
  {:else if mode === 'remove'}
    {#if onremovePlay}
      <PromptRow svg={trash} danger onclick={() => { popover?.hidePopover(); onremovePlay(); }}>Only this play</PromptRow>
    {/if}
    <PromptRow svg={trash} danger onclick={() => choose(null)}>{collection
        ? plural ? 'Remove all episodes' : 'Remove from library'
        : plural ? 'Remove all episode plays' : 'Remove all plays'}</PromptRow>
    <PromptRow svg={xmark} onclick={() => popover?.hidePopover()}>Keep {plural ? 'them' : 'it'}</PromptRow>
    <hr />
    {#if collection}
      <PromptRow svg={disc} onclick={() => editMetadata(true)}>Edit metadata</PromptRow>
    {:else}
      <PromptRow svg={plus} onclick={() => { mode = 'date'; force = true; }}>{plural ? 'Add more plays' : 'Add another play'}</PromptRow>
    {/if}
  {:else}
    {#if adding}<PromptRow svg={check} onclick={remaining}>{collection ? 'Add remaining' : 'Watch remaining'}</PromptRow>{/if}
    <PromptRow svg={trash} danger onclick={() => choose(null)}>Remove all</PromptRow>
    <hr />
    <PromptRow svg={xmark} onclick={() => popover?.hidePopover()}>Nothing</PromptRow>
  {/if}
</PromptPopover>

<style>
.up-to-notice {
  margin-block: var(--space-menu);
}
.watch-control {
  position: relative;
  color: var(--watch-color, var(--brand-tertiary));
  &.card {
    inline-size: var(--watch-card-width);
    block-size: var(--watch-card-height);
    &.small {
      inline-size: var(--watch-card-small-width);
      block-size: var(--watch-card-small-height);
    }
  }
  &[aria-busy='true'] {
    opacity: var(--watch-busy-opacity);
    cursor: wait;
  }
  /* Not out yet: faded, and the tooltip says why. */
  &.locked {
    opacity: var(--opacity-action-disabled);
    & .watch-trigger {
      cursor: not-allowed;
    }
  }
}
.busy {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--color-box);
  color: var(--watch-color, var(--brand-tertiary));
  font-size: var(--font-size-action-icon);
}
.card .busy {
  font-size: var(--font-size-quick-icon-busy);
}
.card.small .busy {
  font-size: var(--font-size-quick-icon-busy-small);
}
.watch-trigger {
  position: relative;
  display: flex;
  align-items: center;
  inline-size: 100%;
  min-block-size: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
  &:focus-visible {
    outline: var(--watch-focus) solid var(--color-input-border-focus);
    outline-offset: calc(-1 * var(--watch-focus));
  }
}
.base {
  display: none;
}
.card .watch-trigger {
  display: grid;
  place-items: center;
  block-size: 100%;
  font-size: var(--font-size-quick-icon);
  .small & {
    font-size: var(--font-size-quick-icon-small);
  }
  .base {
    display: block;
    position: absolute;
    inset: 0;
    background: var(--watch-color, var(--brand-tertiary));
    opacity: var(--watch-fill);
    transition: opacity var(--transition-card);
  }
  & :global(.icon) {
    position: relative;
  }
  .selected &,
  &:is(:hover, :focus-visible) {
    color: var(--color-card-text);
  }
  &:is(:hover, :focus-visible) .base {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .base {
    transition: none;
  }
}
</style>
