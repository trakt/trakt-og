<script lang="ts">
import { invalidateAll } from '$app/navigation';
import { AnalyticsEvent } from '#lib/analytics/AnalyticsEvent.ts';
import { useTrack } from '#lib/analytics/useTrack.ts';
import Dropdown from '#lib/components/dropdown/Dropdown.svelte';
import { toast } from '#lib/components/toast/toast.svelte.ts';
import Tooltip from '#lib/components/tooltip/Tooltip.svelte';
import { type LocaleChoice, localeChoice } from '#lib/i18n/localeChoice.ts';
import { LOCALE_OPTIONS } from '#lib/i18n/localeNames.ts';
import Icon from '#lib/icons/Icon.svelte';
import angleLeft from '#lib/icons/regular/angle-left.svg?raw';
import globeRegular from '#lib/icons/regular/globe.svg?raw';
import circleHalfStroke from '#lib/icons/solid/circle-half-stroke.svg?raw';
import gear from '#lib/icons/solid/gear.svg?raw';
import globe from '#lib/icons/solid/globe.svg?raw';
import list from '#lib/icons/solid/list.svg?raw';
import moon from '#lib/icons/solid/moon.svg?raw';
import sun from '#lib/icons/solid/sun.svg?raw';
import checkThick from '#lib/icons/trakt/check-thick.svg?raw';
import type { DarkKnight } from '#lib/settings/DarkKnight.ts';
import { m } from '#lib/paraglide/messages.js';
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
  /** The language picked here before, or Auto. */
  language: LocaleChoice;
  /** Keeps a new one-click choice in this browser and reloads the page's data. */
  keep: (prefs: OneClick) => Promise<void>;
  /** Goes back to the menu's rows. */
  onback: () => void;
  /** Closes the menu and covers the page while a new language loads. */
  onlanguage: () => Promise<void>;
}

/** A dropdown row: a language has its flag, and Auto an icon in its place. */
type Choice<T extends string> = { value: T; label: string; flag?: string; icon?: string };

const { darkKnight: saved, save, oneClick, language, keep, onback, onlanguage }: Props = $props();
const id = $props.id();
const { track } = useTrack(AnalyticsEvent.Settings);
const { track: trackLocale } = useTrack(AnalyticsEvent.Locale);

const THEMES: readonly { value: DarkKnight; label: () => string; svg: string }[] = [
  { value: 'auto', label: m.header_settings_auto, svg: circleHalfStroke },
  { value: 'false', label: m.header_settings_off, svg: sun },
  { value: 'true', label: m.header_settings_on, svg: moon },
];

// The option lists stay English for the watched button's tooltip, which is on pages that aren't translated yet.
const ONE_CLICK_LABELS: Record<OneClick['watch'] | OneClick['list'], () => string> = {
  ask: m.header_settings_ask,
  now: m.header_settings_just_finished,
  released: m.header_settings_release_date,
  unknown: m.header_settings_unknown_date,
  watchlist: m.header_settings_watchlist,
};
const translated = <T extends keyof typeof ONE_CLICK_LABELS>(options: readonly { value: T }[]) =>
  options.map(({ value }) => ({ value, label: ONE_CLICK_LABELS[value]() }));

// Every page renders on the server, so a new language posts and comes back as this page (`/api/locale`).
const languages = $derived([
  { value: 'auto' as const, label: m.header_settings_auto(), icon: globeRegular },
  ...LOCALE_OPTIONS,
]);
async function pickLanguage(choice: LocaleChoice) {
  trackLocale({ locale: choice });
  await onlanguage();
  localeChoice.submit(choice);
}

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
  the language (Auto for the browser's, kept in this browser, `localeChoice`), what one click on the watched and list buttons does (kept in this browser, `oneClickPrefs`), and a link to every
  setting on Trakt. A hold on either button still opens its prompt, whatever's picked here.
-->
<!-- Every setting lives on Trakt, which resolve() doesn't know. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->

<!-- A language's flag, or Auto's globe, in a slot as wide as either, so every name starts at the same place. -->
{#snippet choice(option: Choice<string>)}
  <span class="choice">
    {#if option.flag}<span class="mark">{option.flag}</span>{:else if option.icon}<span class="mark"><Icon svg={option.icon} /></span>{/if}
    <span class="name">{option.label}</span>
  </span>
{/snippet}

{#snippet setting<T extends string>(
  svg: string,
  label: string,
  options: readonly Choice<T>[],
  current: T,
  onpick: (value: T) => void,
)}
  {@const picked = options.find((option) => option.value === current)}
  <div class="setting">
    <span><Icon {svg} fixedWidth /> {label}</span>
    <span class="field">
      <Dropdown block>
        {#snippet trigger()}
          <span class="visually-hidden">{label}:</span>
          {#if picked}{@render choice(picked)}{/if}
        {/snippet}
        <ul>
          {#each options as option (option.value)}
            <li>
              <button type="button" aria-current={option.value === current} onclick={() => onpick(option.value)}>
                {@render choice(option)}
              </button>
            </li>
          {/each}
        </ul>
      </Dropdown>
    </span>
  </div>
{/snippet}

<ul>
  <li><button type="button" {@attach focus} onclick={onback}><Icon svg={angleLeft} fixedWidth /> {m.header_settings_back()}</button></li>
</ul>
<hr />
<div class="setting">
  <span id="theme-{id}"><Icon svg={moon} fixedWidth /> Dark Knight</span>
  <span class="switch" role="radiogroup" aria-labelledby="theme-{id}">
    {#each THEMES as theme (theme.value)}
      <Tooltip text={theme.label()}>
        {#snippet trigger(tooltip)}
          <label {...tooltip}>
            <input class="visually-hidden" type="radio" name="theme-{id}" value={theme.value}
              checked={darkKnight === theme.value} onchange={() => pickTheme(theme.value)} />
            <Icon svg={theme.svg} label={theme.label()} />
          </label>
        {/snippet}
      </Tooltip>
    {/each}
  </span>
</div>
{@render setting(globe, m.header_settings_language(), languages, language, pickLanguage)}
<hr />
{@render setting(checkThick, m.header_settings_watched(), translated(ONE_CLICK_WATCH), prefs.watch,
  (watch) => choose({ ...prefs, watch }, 'watch'))}
{@render setting(list, m.header_settings_lists(), translated(ONE_CLICK_LIST), prefs.list,
  (list) => choose({ ...prefs, list }, 'list'))}
<hr />
<ul>
  <li><a href={traktUrls.settings} target="_blank" rel="noopener"><Icon svg={gear} fixedWidth /> {m.header_settings_all()}</a></li>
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

    & > span:first-child {
      display: flex;
      align-items: center;
      gap: var(--space-menu-icon);
    }
  }

  /* Every dropdown fills it, as wide as the Dark Knight switch. */
  .field {
    inline-size: var(--size-menu-setting);
  }

  .choice {
    display: inline-flex;
    align-items: center;
    gap: var(--space-menu-icon);
    max-inline-size: 100%;
    vertical-align: top;
  }

  /* A long name ends in an ellipsis on the dropdown, before its caret. */
  .name {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mark {
    display: inline-grid;
    flex: none;
    place-items: center;
    inline-size: 1.25em;
  }

  .switch {
    inline-size: var(--size-menu-setting);
    block-size: var(--control-height);
    border: 1px solid var(--color-control-border);
    border-radius: var(--radius-control);
    background-color: var(--color-control-raised-bg);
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
