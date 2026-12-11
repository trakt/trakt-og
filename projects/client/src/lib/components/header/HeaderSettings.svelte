<script lang="ts">
import { invalidateAll } from '$app/navigation';
import { AnalyticsEvent } from '#lib/analytics/AnalyticsEvent.ts';
import { useTrack } from '#lib/analytics/useTrack.ts';
import Caret from '#lib/components/dropdown/Caret.svelte';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import Icon from '#lib/icons/Icon.svelte';
import angleLeft from '#lib/icons/regular/angle-left.svg?raw';
import circleHalfStroke from '#lib/icons/solid/circle-half-stroke.svg?raw';
import gear from '#lib/icons/solid/gear.svg?raw';
import list from '#lib/icons/solid/list.svg?raw';
import moon from '#lib/icons/solid/moon.svg?raw';
import sun from '#lib/icons/solid/sun.svg?raw';
import checkThick from '#lib/icons/trakt/check-thick.svg?raw';
import type { DarkKnight } from '#lib/settings/DarkKnight.ts';
import type { OneClick } from '#lib/settings/OneClick.ts';
import { ONE_CLICK_LIST, ONE_CLICK_WATCH } from '#lib/settings/oneClickOptions.ts';
import type { SaveSettingsResult } from '#lib/settings/saveSettings.ts';
import { setDarkKnight } from '#lib/settings/setDarkKnight.ts';
import type { SettingsBody } from '#lib/settings/SettingsBody.ts';
import { traktUrls } from '#lib/traktUrls.ts';

interface Props {
  /** The viewer's saved Dark Knight setting. */
  darkKnight: DarkKnight;
  /** Saves a new Dark Knight setting to the account. */
  save: (body: SettingsBody) => Promise<SaveSettingsResult>;
  /** What one click on the watched and list buttons does now. */
  oneClick: OneClick;
  /** Keeps a new one-click choice in this browser and reloads the page's data. */
  keep: (prefs: OneClick) => Promise<void>;
  /** Goes back to the menu's rows. */
  onback: () => void;
}

const { darkKnight: saved, save, oneClick, keep, onback }: Props = $props();
const id = $props.id();
const { track } = useTrack(AnalyticsEvent.Settings);

const THEMES: readonly { value: DarkKnight; label: string; svg: string }[] = [
  { value: 'auto', label: 'Auto', svg: circleHalfStroke },
  { value: 'false', label: 'Off', svg: sun },
  { value: 'true', label: 'On', svg: moon },
];

// The saved setting until a change answers. Auto follows the system.
let darkKnight = $derived(saved);
async function pickTheme(value: DarkKnight) {
  const before = darkKnight;
  darkKnight = value;
  const done = await setDarkKnight({ value, save, reload: invalidateAll, notify: toast.error, root: document.documentElement });
  if (!done) darkKnight = before;
}

// The choice shows at once; the buttons on the page follow once the data reloads.
let prefs = $derived(oneClick);
function choose(next: OneClick, button: 'watch' | 'list') {
  prefs = next;
  track({ settings: `${button}_one_click` });
  void keep(next);
}

const focus = (button: HTMLButtonElement) => button.focus();
</script>

<!--
  The profile menu's Settings view, in place of its rows: Back, Dark Knight (Auto, Off or On, saved to the account),
  what one click on the watched and list buttons does (kept in this browser, `oneClickPrefs`), and a link to every
  setting on Trakt. A hold on either button still opens its prompt, whatever's picked here.
-->
<!-- Every setting lives on Trakt, which resolve() doesn't know. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#snippet setting<T extends string>(
  name: string,
  svg: string,
  label: string,
  options: readonly { value: T; label: string }[],
  current: T,
  onpick: (value: T) => void,
)}
  <div class="setting">
    <label for="{name}-{id}"><Icon {svg} fixedWidth /> {label}</label>
    <span class="field">
      <select id="{name}-{id}" value={current}
        onchange={(event) => onpick(event.currentTarget.value as T)}>
        {#each options as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <Caret />
    </span>
  </div>
{/snippet}

<ul>
  <li><button type="button" {@attach focus} onclick={onback}><Icon svg={angleLeft} fixedWidth /> Back</button></li>
</ul>
<hr />
<div class="setting">
  <span id="theme-{id}"><Icon svg={moon} fixedWidth /> Dark Knight</span>
  <span class="switch" role="radiogroup" aria-labelledby="theme-{id}">
    {#each THEMES as theme (theme.value)}
      <Tooltip text={theme.label}>
        {#snippet trigger(tooltip)}
          <label {...tooltip}>
            <input class="visually-hidden" type="radio" name="theme-{id}" value={theme.value}
              checked={darkKnight === theme.value} onchange={() => pickTheme(theme.value)} />
            <Icon svg={theme.svg} label={theme.label} />
          </label>
        {/snippet}
      </Tooltip>
    {/each}
  </span>
</div>
{@render setting('watch', checkThick, 'Watched', ONE_CLICK_WATCH, prefs.watch, (watch) => choose({ ...prefs, watch }, 'watch'))}
{@render setting('list', list, 'Lists', ONE_CLICK_LIST, prefs.list, (list) => choose({ ...prefs, list }, 'list'))}
<hr />
<ul>
  <li><a href={traktUrls.settings} target="_blank" rel="noopener"><Icon svg={gear} fixedWidth /> All Settings</a></li>
</ul>

<style>
  /* A row like the menu's links: the setting's icon and name, then its choice at the end, every choice as wide. */
  .setting {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-menu-check);
    padding: var(--space-menu-row);
    /* The controls are taller than a link row's text, so the rows sit closer than links do. */
    padding-block: calc(var(--space-menu-row-block) / 2);
    white-space: nowrap;

    & > :is(label, span:first-child) {
      display: flex;
      align-items: center;
      gap: var(--space-menu-icon);
    }
  }

  .field {
    position: relative;
    display: flex;
    align-items: center;

    & :global(.caret) {
      position: absolute;
      inset-inline-end: var(--space-control-inline);
      pointer-events: none;
    }
  }

  select,
  .switch {
    inline-size: var(--size-menu-setting);
    block-size: var(--control-height);
    border: 1px solid var(--color-control-border);
    border-radius: var(--radius-control);
    background-color: var(--color-control-raised-bg);
  }

  select {
    padding: 0 calc(var(--space-control-inline) * 2 + var(--font-size-caret)) 0 var(--space-control-inline);
    color: var(--color-control-text);
    font: inherit;
    appearance: none;
    cursor: pointer;

    &:is(:hover, :focus-visible) {
      border-color: var(--color-control-border-hover);
      outline: none;
    }
  }

  /* Dark Knight's Auto, Off and On side by side, the picked one in its blue. */
  .switch {
    display: flex;
    overflow: hidden;

    & label {
      display: grid;
      flex: 1;
      place-items: center;
      color: var(--color-control-muted);
      cursor: pointer;
      transition: background-color 0.25s, color 0.25s;

      /* A shown tooltip's span can sit between two, so the line goes on every one but the first. */
      &:not(:first-of-type) {
        border-inline-start: 1px solid var(--color-control-border);
      }

      &:is(:hover, :has(:focus-visible)) {
        background-color: var(--color-menu-row-hover);
        color: var(--color-menu-row-hover-text);
      }

      &:has(:checked) {
        background-color: var(--color-dark-knight-on-bg);
        color: var(--color-dark-knight-on);
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .switch label {
      transition: none;
    }
  }
</style>
