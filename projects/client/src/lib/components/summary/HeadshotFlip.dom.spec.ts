import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fallbackArt } from '#lib/images/fallbackArt.ts';
import HeadshotFlip from './HeadshotFlip.svelte';

// The poster's badges reach the API client, which reads an env SvelteKit only sets in the app.
vi.mock('$app/env/public', () => ({ PUBLIC_TRAKT_API: '' }));

const headshot = 'https://media.trakt.tv/people/1/medium/headshot.webp';
const season = 'https://media.trakt.tv/portraits/show-2-s1-1/medium/portrait.webp?verify=t';
const show = 'https://media.trakt.tv/portraits/show-2-1/medium/portrait.webp?verify=t';

const mounted: Record<string, unknown>[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.innerHTML = '';
});

const render = (portraits: string[]) => {
  mounted.push(
    mount(HeadshotFlip, {
      target: document.body,
      props: { headshot, portraits, placeholder: '/fry.png', alt: 'Walter' },
    }),
  );
  flushSync();
};

const image = () => document.querySelector('.card img') as HTMLImageElement;
const button = () => document.querySelector<HTMLButtonElement>('button.peek');

/** The image as the broken-image handler leaves it: `src` loaded. */
const loaded = (src: string) => {
  image().src = src;
  Object.defineProperty(image(), 'complete', { configurable: true, value: true });
  Object.defineProperty(image(), 'naturalWidth', { configurable: true, value: 400 });
  image().dispatchEvent(new Event('load'));
  flushSync();
};

describe('component: HeadshotFlip', () => {
  it('should open on the best portrait, with the headshot behind it', () => {
    render([season, show]);

    const src = image().getAttribute('src') ?? '';
    const next = fallbackArt(src) ?? '';

    expect(src.split('#')[0]).toBe(season);
    expect(next.split('#')[0]).toBe(show);
    expect(fallbackArt(next)).toBe(headshot);
  });

  it('should offer the flip once a portrait loads, and flip to the headshot and back', async () => {
    render([season, show]);
    loaded(`${show}#fallback=${encodeURIComponent(headshot)}`);

    expect(button()?.getAttribute('aria-label')).toBe('Show headshot');
    expect(document.querySelector('.peek img')?.getAttribute('src')).toBe(headshot);

    button()?.click();
    await new Promise((resolve) => setTimeout(resolve));
    flushSync();

    expect(image().getAttribute('src')).toBe(headshot);
    expect(button()?.getAttribute('aria-label')).toBe('Show portrait');

    button()?.click();
    await new Promise((resolve) => setTimeout(resolve));
    flushSync();

    expect(image().getAttribute('src')).toBe(show);
  });

  it('should leave the flip out when every portrait is missing and the headshot shows', () => {
    render([season, show]);
    loaded(headshot);

    expect(button()).toBeNull();
  });

  it('should be the headshot alone without portraits', () => {
    render([]);

    expect(image().getAttribute('src')).toBe(headshot);
    expect(button()).toBeNull();
  });
});
