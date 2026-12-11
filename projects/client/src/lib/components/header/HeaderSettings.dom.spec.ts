import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DarkKnight } from '#lib/settings/DarkKnight.ts';
import type { OneClick } from '#lib/settings/OneClick.ts';
import type { SettingsBody } from '#lib/settings/SettingsBody.ts';
import HeaderSettings from './HeaderSettings.svelte';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn(() => Promise.resolve()) }));

const mounted: Record<string, unknown>[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.innerHTML = '';
});

function render({
  oneClick = { watch: 'ask', list: 'ask' },
  darkKnight = 'auto',
}: {
  oneClick?: OneClick;
  darkKnight?: DarkKnight;
} = {}) {
  const keep = vi.fn((_prefs: OneClick) => Promise.resolve());
  const save = vi.fn((_body: SettingsBody) => Promise.resolve({ saved: true, errors: [] }));
  const onback = vi.fn();
  mounted.push(mount(HeaderSettings, { target: document.body, props: { darkKnight, save, oneClick, keep, onback } }));
  flushSync();
  return { keep, save, onback };
}

const select = (label: string) => {
  const id = [...document.querySelectorAll('label')].find((row) => row.textContent?.trim() === label)?.htmlFor;
  return document.getElementById(id ?? '') as HTMLSelectElement | null;
};
const theme = (value: DarkKnight) =>
  document.querySelector<HTMLInputElement>(`[role="radiogroup"] input[value="${value}"]`);

function pick(target: HTMLSelectElement | null, value: string) {
  if (!target) return;
  target.value = value;
  target.dispatchEvent(new Event('change', { bubbles: true }));
  flushSync();
}

describe('component: HeaderSettings', () => {
  it('should show what each button does now', () => {
    render({ oneClick: { watch: 'released', list: 'watchlist' } });

    expect(select('Watched')?.value).toBe('released');
    expect(select('Lists')?.value).toBe('watchlist');
  });

  it("should keep a new choice for one button and the other button's as it was", () => {
    const { keep } = render({ oneClick: { watch: 'ask', list: 'watchlist' } });

    pick(select('Watched'), 'now');

    expect(keep).toHaveBeenCalledWith({ watch: 'now', list: 'watchlist' });
  });

  it('should keep both choices made one after the other', () => {
    const { keep } = render();

    pick(select('Watched'), 'unknown');
    pick(select('Lists'), 'watchlist');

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
