import type { OverlaySlices } from '../overlay/OverlaySlices.ts';

type Params = Pick<OverlaySlices, 'progressHidden' | 'watchedShows' | 'dropped' | 'rewatching'>;

const uniqueEpisodes = (seasons: OverlaySlices['watchedShows'] extends ReadonlyMap<number, infer S> ? S : never) =>
  [...seasons].reduce((total, [number, episodes]) => (number > 0 ? total + episodes.size : total), 0);

/**
 * The shows hidden from Watched progress that the stats still count as in progress, by the stats cron's rule: started,
 * not dropped, and rewatching or short of an aired episode, specials aside. The progress page leaves hidden shows out,
 * so the dashboard takes them off its In Progress count.
 */
export function hiddenInProgress({ progressHidden, watchedShows, dropped, rewatching }: Params): number {
  const { shows, aired } = progressHidden.watched;
  return [...shows].filter((id) => {
    const seasons = watchedShows.get(id);
    if (!seasons || dropped.has(id)) return false;
    const total = aired.get(id) ?? 0;
    return rewatching.has(id) || total === 0 || uniqueEpisodes(seasons) < total;
  }).length;
}
