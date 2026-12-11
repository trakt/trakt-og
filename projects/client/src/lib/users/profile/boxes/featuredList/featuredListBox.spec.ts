import { describe, expect, it } from 'vitest';
import { boxExtraLoader } from '../boxExtraLoader.ts';
import { boxPersonas } from '../boxPersonas.ts';
import { featuredListBox } from './featuredListBox.ts';

const { lena, sam } = boxPersonas;

const list = (name: string, privacy: string, items: number) => ({
  name,
  privacy,
  ids: { slug: name.toLowerCase().replace(/\W+/g, '-') },
  likes: 0,
  item_count: items,
  comment_count: 0,
  updated_at: '2026-10-01T00:00:00.000Z',
  images: { posters: ['https://media.trakt.tv/movies/843/medium/poster.webp'] },
});

const answeringLists = (lists: readonly unknown[]) =>
  boxExtraLoader({
    fetch: () => Promise.resolve(Response.json(lists)),
    token: null,
    id: 'sam',
    joinedAt: null,
    today: 0,
  });

const withLists = { ...sam.input, stats: { ...sam.input.stats, lists: 2 } };

describe('featuredListBox', () => {
  it("should show the owner's top list with its size and posters", async () => {
    const { score, entry } = await featuredListBox.evaluate(lena.input, lena.extras());
    expect(score).toBe(50);
    expect(entry?.view).toMatchObject({
      name: '80s Horror Essentials',
      href: '/users/lena/lists/80s-horror-essentials',
      items: 87,
      image: 'https://media.trakt.tv/movies/843/thumb/fanart.webp',
      next: [],
    });
    expect(entry?.view.posters).toHaveLength(3);
  });

  it('should skip lists only some people can see', async () => {
    const loader = answeringLists([
      list('Secret', 'private', 9),
      list('Friends', 'friends', 9),
      list('Open', 'public', 4),
    ]);
    expect((await featuredListBox.evaluate(withLists, loader)).entry?.view).toMatchObject({
      name: 'Open',
      href: '/users/sam/lists/open',
      items: 4,
    });
  });

  it('should show the watchlist with its next titles when no list is public', async () => {
    const loader = answeringLists([list('Secret', 'private', 9)]);
    const { score, entry } = await featuredListBox.evaluate(withLists, loader);
    expect(score).toBe(22);
    expect(entry?.view).toMatchObject({ name: 'Watchlist', href: '/users/sam/watchlist', items: 3 });
    expect(entry?.view.next).toHaveLength(3);
  });

  it('should show the watchlist for a user with no lists', async () => {
    expect((await featuredListBox.evaluate(sam.input, sam.extras())).entry?.view.name).toBe('Watchlist');
  });

  it('should show the empty state for an empty watchlist', async () => {
    const input = { ...sam.input, watchlist: { count: 0, rows: [] } };
    expect(await featuredListBox.evaluate(input, sam.extras())).toMatchObject({
      score: null,
      entry: { view: { items: 0, posters: [], next: [] } },
    });
  });
});
