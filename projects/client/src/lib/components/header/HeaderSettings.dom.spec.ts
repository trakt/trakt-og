import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type LocaleChoice, localeChoice } from '#lib/i18n/localeChoice.ts';
import type { DarkKnight } from '#lib/settings/DarkKnight.ts';
import type { OneClick } from '#lib/settings/OneClick.ts';
import type { SettingsBody } from '#lib/settings/SettingsBody.ts';
import HeaderSettings from './HeaderSettings.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn(() => Promise.resolve()) }));
// happy-dom has no Popover API; picking a row closes the dropdown's menu.
HTMLElement.prototype.hidePopover ??= () => {};

const mounted: Record<string, unknown>[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.innerHTML = '';
});

function render({
  oneClick = { watch: 'ask', list: 'ask' },
  darkKnight = 'auto',
  language = 'auto',
}: {
  oneClick?: OneClick;
  darkKnight?: DarkKnight;
  language?: LocaleChoice;
} = {}) {
  const keep = vi.fn((_prefs: OneClick) => Promise.resolve());
  const save = vi.fn((_body: SettingsBody) => Promise.resolve({ saved: true, errors: [] }));
  const onback = vi.fn();
  const onlanguage = vi.fn(() => Promise.resolve());
  mounted.push(
    mount(HeaderSettings, {
      target: document.body,
      props: { darkKnight, save, oneClick, language, keep, onback, onlanguage },
    }),
  );
  flushSync();
  return { keep, save, onback, onlanguage };
}

const row = (label: string) =>
  [...document.querySelectorAll('.setting')].find(
    (setting) => setting.firstElementChild?.textContent?.trim() === label,
  );
const rowOptions = (label: string) => [...(row(label)?.querySelectorAll<HTMLButtonElement>('li button') ?? [])];
const picked = (label: string) =>
  rowOptions(label)
    .find((option) => option.getAttribute('aria-current') === 'true')
    ?.textContent?.replace(/\s+/g, ' ')
    .trim();
const theme = (value: DarkKnight) =>
  document.querySelector<HTMLInputElement>(`[role="radiogroup"] input[value="${value}"]`);

function pick(label: string, option: string) {
  rowOptions(label)
    .find((button) => button.textContent?.replace(/\s+/g, ' ').trim() === option)
    ?.click();
  flushSync();
}

describe('component: HeaderSettings', () => {
  it('should show what each button does now', () => {
    render({ oneClick: { watch: 'released', list: 'watchlist' } });

    expect(picked('Watched')).toBe('Release date');
    expect(picked('Lists')).toBe('Watchlist');
  });

  it('should name the picked choice on its dropdown, with the setting for screen readers', () => {
    render({ oneClick: { watch: 'released', list: 'ask' } });

    expect(row('Watched')?.querySelector('.trigger')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Watched: Release date',
    );
  });

  it("should keep a new choice for one button and the other button's as it was", () => {
    const { keep } = render({ oneClick: { watch: 'ask', list: 'watchlist' } });

    pick('Watched', 'Just finished');

    expect(keep).toHaveBeenCalledWith({ watch: 'now', list: 'watchlist' });
  });

  it('should keep both choices made one after the other', () => {
    const { keep } = render();

    pick('Watched', 'Unknown date');
    pick('Lists', 'Watchlist');

    expect(keep).toHaveBeenLastCalledWith({ watch: 'unknown', list: 'watchlist' });
  });

  describe('for Dark Knight', () => {
    it('should check the saved setting', () => {
      render({ darkKnight: 'true' });

      expect(theme('true')?.checked).toBe(true);
      expect(theme('auto')?.checked).toBe(false);
    });

    it('should save the one picked, Auto included', () => {
      const { save } = render({ darkKnight: 'true' });

      theme('auto')?.click();
      flushSync();

      expect(save).toHaveBeenCalledWith({ browsing: { dark_knight: 'auto' } });
    });
  });

  describe('for the language', () => {
    it("should follow the browser's until one is picked", () => {
      render();

      expect(picked('Language')).toBe('Auto');
      expect(rowOptions('Language')[0]?.textContent?.trim()).toBe('Auto');
    });

    it('should show the picked one with its flag, named in its own language', () => {
      render({ language: 'ja-JP' });

      expect(picked('Language')).toBe('🇯🇵 日本語');
    });

    it('should cover the page before the new one loads', async () => {
      const submit = vi.spyOn(localeChoice, 'submit').mockImplementation(() => {});
      const { onlanguage } = render();

      pick('Language', '🇩🇪 Deutsch');
      await vi.waitFor(() => expect(submit).toHaveBeenCalledWith('de-DE'));

      expect(onlanguage.mock.invocationCallOrder[0]).toBeLessThan(submit.mock.invocationCallOrder[0] ?? 0);
      submit.mockRestore();
    });
  });

  it('should put focus on Back, which goes back to the menu', () => {
    const { onback } = render();
    const back = document.activeElement;

    expect(back?.textContent?.trim()).toBe('Back');
    (back as HTMLButtonElement | null)?.click();
    expect(onback).toHaveBeenCalledOnce();
  });

  it('should link to every setting on Trakt', () => {
    render();

    const link = [...document.querySelectorAll('a')].find((anchor) => anchor.textContent?.trim() === 'All Settings');
    expect(link?.getAttribute('href')).toMatch(/\/settings$/);
  });
});
