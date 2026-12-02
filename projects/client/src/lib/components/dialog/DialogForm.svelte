<!--
  An art dialog's form: its fields in a column, then a footer bar with the save shortcut hint, Cancel and the red
  Save. With no fields (check in), it's the footer bar alone. Cmd or Ctrl+Enter anywhere in it saves. `onsubmit` only runs when it isn't busy or disabled. `verb` names
  the shortcut's action ("to send"), and `hint` takes the shortcut's place to say why Save is off. `start` leads the
  footer, like the notes dialog's delete icon. `confirm` pulls the buttons in to 14px from the right, for a dialog
  that only asks to go ahead (check in, a cover image).
    <DialogForm save="Save Note" {busy} onsubmit={() => onsave(draft)} oncancel={() => (open = false)}>...</DialogForm>
-->
<script lang="ts">
import type { Snippet } from 'svelte';
import { modifierKey } from './modifierKey.ts';
import { submitShortcut } from './submitShortcut.ts';

interface Props {
  /** The Save button's text. */
  save: string;
  busy?: boolean;
  /** Save is off: a new list without a name, the notes or lists limit reached. */
  disabled?: boolean;
  /** The shortcut hint's action: "save", or "send" for a report. */
  verb?: string;
  /** Why Save is off, in place of the shortcut hint: "Pick a reason to send". */
  hint?: string;
  onsubmit: () => void;
  oncancel: () => void;
  start?: Snippet;
  /** A confirm with no fields (check in, a cover image): the buttons as far from the right as the top and bottom. */
  confirm?: boolean;
  children?: Snippet;
}

const {
  save,
  busy = false,
  disabled = false,
  verb = 'save',
  hint,
  onsubmit,
  oncancel,
  start,
  confirm = false,
  children,
}: Props = $props();
const id = $props.id();
// The server can't tell the platform, so the hint starts as Ctrl and the browser corrects it.
const showModifier = (kbd: HTMLElement) => {
  kbd.textContent = modifierKey(navigator.platform);
};
</script>

<form
  class="dialog-form"
  aria-busy={busy}
  {@attach submitShortcut}
  onsubmit={(event) => {
    event.preventDefault();
    if (!busy && !disabled) onsubmit();
  }}
>
  {#if children}<div class="fields">{@render children()}</div>{/if}
  <footer class={{ confirm }}>
    {@render start?.()}
    {#if hint}
      <span id="{id}-hint" class="hint">{hint}</span>
    {:else}
      <span class="shortcut"><kbd {@attach showModifier}>Ctrl</kbd><kbd>↵</kbd> to {verb}</span>
    {/if}
    <button type="button" class="cancel" onclick={oncancel}>Cancel</button>
    <button type="submit" class="save" disabled={busy || disabled} aria-busy={busy}
      aria-describedby={hint ? `${id}-hint` : undefined}>{save}</button>
  </footer>
</form>

<style>
.fields {
  display: grid;
  gap: var(--dialog-art-gap);
  padding: var(--dialog-art-body-top) var(--dialog-art-inline) 0;
}

footer {
  display: flex;
  align-items: center;
  gap: var(--dialog-art-footer-gap);
  padding: var(--dialog-art-footer-padding);
  border-block-start: 1px solid var(--color-dialog-art-border);
  background-color: var(--color-dialog-art-footer-bg);

  &.confirm {
    padding-inline-end: var(--dialog-art-confirm-footer-end);
  }
}

.fields + footer {
  margin-block-start: var(--dialog-art-body-top);
}

.hint {
  flex: 1;
  color: var(--color-dialog-art-hint);
  font-size: var(--font-size-dialog-art-hint);
}

.shortcut {
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: var(--dialog-art-kbd-gap);
  color: var(--color-dialog-art-hint);
  font-size: var(--font-size-dialog-art-hint);

  /* Touch screens rarely have the keys. */
  @media (hover: none) {
    visibility: hidden;
  }
}

kbd {
  padding: var(--dialog-art-kbd-padding);
  border: 1px solid var(--color-dialog-art-kbd-border);
  border-block-end-width: 2px;
  border-radius: var(--radius-toggle-chip-count);
  font-family: var(--font-headings);
  font-size: var(--font-size-dialog-art-kbd);
  font-weight: var(--font-weight-headings);
}

button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: var(--dialog-art-button-height);
  padding: var(--dialog-art-button-padding);
  border: 1px solid var(--color-dialog-art-secondary-border);
  border-radius: var(--radius-control);
  background: var(--color-dialog-art-secondary-bg);
  color: var(--color-control-text);
  font-family: var(--font-headings);
  font-size: var(--font-size-dialog-art-button);
  font-weight: var(--font-weight-headings-heavy);
  line-height: 1;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--color-dialog-art-secondary-border-hover);
    background-color: var(--color-dialog-art-secondary-hover);
  }
}

.save {
  border-color: var(--brand-primary);
  background-color: var(--brand-primary);
  color: var(--color-text-inverse);

  &:hover:not(:disabled) {
    border-color: var(--brand-primary-darken);
    background-color: var(--brand-primary-darken);
  }

  &:disabled {
    opacity: var(--opacity-action-disabled);
    cursor: default;
  }
}
</style>
