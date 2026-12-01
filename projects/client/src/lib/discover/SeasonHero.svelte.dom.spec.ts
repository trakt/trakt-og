import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SeasonHero from './SeasonHero.svelte';
import type { SeasonPick } from './toSeasonPicks.ts';

const loads = vi.hoisted(() => new Map<string, (ok: boolean) => void>());
vi.mock('./canLoadImage.ts', () => ({
  canLoadImage: (url: string) => new Promise<boolean>((resolve) => loads.set(url, resolve)),
}));
vi.mock('#lib/api/apiEnvironment.ts', () => ({ apiEnvironment: () => ({}) }));

const pick = (id: number): SeasonPick => ({
  key: `show-${id}`,
  type: 'show',
  id,
  href: `/shows/show-${id}`,
  title: `Show ${id}`,
  released: true,
  genres: [],
  fanart: `https://media.trakt.tv/shows/${id}/full/fanart.webp`,
  source: 'trending',
});

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  loads.clear();
  document.body.innerHTML = '';
});

const render = () => {
  const component = mount(SeasonHero, {
    target: document.body,
    props: { title: 'Spooky Season', eyebrow: 'October on Trakt', picks: [pick(1), pick(2)] },
  });
  cleanups.push(() => unmount(component));
  flushSync();
};

const settle = async (url: string, ok: boolean) => {
  loads.get(url)?.(ok);
  await tick();
  await tick();
  flushSync();
};

const backdrops = () => [...document.querySelectorAll<HTMLImageElement>('img.backdrop')].map((image) => image.src);

describe('component: SeasonHero', () => {
  it('should not draw the first backdrop before its fanart is known to load', async () => {
    render();

    expect(backdrops()).toEqual([]);

    await settle(pick(1).fanart ?? '', true);

    expect(backdrops()).toEqual([pick(1).fanart]);
  });

  it('should move to the next pick without drawing a missing fanart', async () => {
    render();

    await settle(pick(1).fanart ?? '', false);

    expect(backdrops()).toEqual([]);

    await settle(pick(2).fanart ?? '', true);

    expect(backdrops()).toEqual([pick(2).fanart]);
  });
});
