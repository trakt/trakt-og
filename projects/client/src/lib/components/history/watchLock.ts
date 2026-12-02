import type { WatchTarget } from './WatchTarget.ts';

/**
 * Why nothing can be added to history yet, as the locked control's tooltip: it isn't out, or it's a show or season
 * with no episodes aired (a premiere date already passed doesn't make one watchable). Plays already there stay
 * removable, so having history never locks.
 */
export function watchLock(
  target: Pick<WatchTarget, 'type' | 'released' | 'airedEpisodes'>,
  hasHistory: boolean,
): string | undefined {
  if (hasHistory) return undefined;
  if (target.released === false) return 'Not released yet';
  if ((target.type === 'show' || target.type === 'season') && target.airedEpisodes === 0) {
    return 'No episodes aired yet';
  }
  return undefined;
}
