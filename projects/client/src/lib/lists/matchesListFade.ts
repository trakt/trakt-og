import { fadeHideOptions, matchesFadeHide } from '../components/filters/fadeHide.ts';
import type { OverlayState } from '../overlay/createOverlay.svelte.ts';
import type { QuickIconFill } from '../components/media/quickIconFill.ts';
import type { ListItemCard } from './toListItemCard.ts';

/**
 * The release and airing choices, as the API applied them: to movies and shows only. Undefined for any other option.
 */
function matchesRelease(option: string, release: ListItemCard['release'], now: Date): boolean | undefined {
  const at = release?.at;
  const out = !!at && new Date(at) <= now;
  switch (option) {
    case 'released':
      return Boolean(release) && out;
    case 'unreleased':
      return Boolean(release) && !out;
    case 'noreleasedate':
      return Boolean(release) && !at;
    case 'ended':
      return ['ended', 'canceled'].includes(release?.status ?? '');
    case 'airing':
      return release?.status === 'returning series';
    default:
      return undefined;
  }
}

/** Notes and release facts are list data; the other fade choices use the same overlay state as charts. */
export function matchesListFade({
  option,
  notes,
  release,
  now,
  state,
  fill,
}: {
  option: string;
  notes?: string;
  release?: ListItemCard['release'];
  now: Date;
  state: OverlayState;
  fill: Pick<QuickIconFill, 'watched' | 'collected'>;
}) {
  if (option === 'notes') return Boolean(notes?.trim());
  if (option === 'nonotes') return !notes?.trim();
  const released = matchesRelease(option, release, now);
  if (released !== undefined) return released;
  const known = fadeHideOptions.find(({ id }) => id === option);
  return known ? matchesFadeHide(known.id, state, fill) : false;
}
