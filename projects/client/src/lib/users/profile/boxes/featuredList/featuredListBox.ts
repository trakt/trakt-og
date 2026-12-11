import { mediaImage } from '../../../../images/mediaImage.ts';
import { boxMath } from '../boxMath.ts';
import { defineProfileBox } from '../defineProfileBox.ts';
import { fetchUserLists } from '../fetchUserLists.ts';
import { posterArt } from '../topList/posterArt.ts';
import FeaturedListBox from './FeaturedListBox.svelte';
import type { FeaturedListView } from './FeaturedListView.ts';

type WatchlistMedia = {
  readonly type: 'movie' | 'show';
  readonly ids: { readonly trakt: number };
  readonly title: string;
};

type Lists = Awaited<ReturnType<typeof fetchUserLists>>;

/** The owner's top public list: the API sends lists in the order they set, and only a public one shows everyone. */
const featuredListOf = (lists: Lists | undefined) => lists?.find((list) => list.privacy === 'public');

/** Tops out at 50 on purpose: a good filler, rarely a headliner. */
const scoreFor = (items: number) => (items > 0 ? 100 * (0.2 + 0.3 * boxMath.cap(items, 50)) : null);

/**
 * The owner's top public list, or the watchlist when they have none, with its size and a stack of its first three
 * posters. The watchlist also names what's next up; a list's posters come without titles.
 */
export const featuredListBox = defineProfileBox({
  key: 'featured-list',
  group: 'image',
  floor: true,
  component: FeaturedListBox,
  extra: { load: fetchUserLists, when: ({ stats }) => (stats.lists ?? 0) >= 1 },
  score: ({ watchlist }, lists) => scoreFor(featuredListOf(lists)?.item_count ?? watchlist.count),
  view: ({ profile, watchlist }, lists): FeaturedListView => {
    const featured = featuredListOf(lists);
    if (featured) {
      const posters = (featured.images?.posters ?? []).slice(0, 3);
      return {
        name: featured.name,
        href: `/users/${profile.slug}/lists/${featured.ids.slug}`,
        items: featured.item_count,
        image: posterArt(posters.at(0), 'fanart'),
        posters: posters.flatMap((poster) => posterArt(poster, 'poster') ?? []),
        next: [],
      };
    }
    const rows = watchlist.count > 0 ? watchlist.rows.slice(0, 3) : [];
    const media = rows.flatMap((row): WatchlistMedia[] => {
      if (row.movie) return [{ type: 'movie', ...row.movie }];
      return row.show ? [{ type: 'show', ...row.show }] : [];
    });
    const [first] = media;
    const art = (slot: 'poster' | 'fanart', { type, ids }: WatchlistMedia) =>
      mediaImage({ type, id: ids.trakt, slot, size: 'thumb' });
    return {
      name: 'Watchlist',
      href: `/users/${profile.slug}/watchlist`,
      items: watchlist.count,
      image: first ? art('fanart', first) : undefined,
      posters: media.map((item) => art('poster', item)),
      next: media.map(({ title }) => title),
    };
  },
});
