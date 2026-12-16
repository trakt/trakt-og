import { error } from '@sveltejs/kit';
import { loadSubpageMedia } from '../subpage/loadSubpageMedia.ts';
import { canSeeAwards } from './canSeeAwards.ts';
import { fetchAwards } from './fetchAwards.ts';
import { toAwardCeremonies } from './toAwardCeremonies.ts';
import { toAwards } from './toAwards.ts';
import { toAwardTiles } from './toAwardTiles.ts';

type Params = Pick<Parameters<typeof loadSubpageMedia>[0], 'fetch' | 'parent'> & {
  item: { readonly type: 'movie' | 'show'; readonly id: string };
};

/**
 * A movie's or show's awards page: the subpage header, the tiles, then a section per ceremony, its years down a rail.
 * Directors only; anyone else gets the 404, and the awards aren't read for them.
 */
export async function loadAwardsPage({ fetch, parent, item }: Params) {
  const [subpage, rows] = await Promise.all([
    loadSubpageMedia({ fetch, parent, item, suffix: 'awards', neighbours: false }),
    parent().then(({ user }) => (canSeeAwards(user) ? fetchAwards({ fetch, type: item.type, id: item.id }) : [])),
  ]);
  if (!canSeeAwards(subpage.user)) error(404, 'Not found');
  const awards = toAwards(rows);
  return {
    ...subpage,
    tiles: toAwardTiles(awards),
    ceremonies: toAwardCeremonies(awards, subpage.datePreferences.order),
  };
}
