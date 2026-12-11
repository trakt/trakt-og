import type { OneClick } from './OneClick.ts';

/** The watched button's one-click choices, as the settings menu and the button's tooltip name them. */
export const ONE_CLICK_WATCH: readonly { value: OneClick['watch']; label: string }[] = [
  { value: 'ask', label: 'Ask' },
  { value: 'now', label: 'Just finished' },
  { value: 'released', label: 'Release date' },
  { value: 'unknown', label: 'Unknown date' },
];

/** The list button's one-click choices. */
export const ONE_CLICK_LIST: readonly { value: OneClick['list']; label: string }[] = [
  { value: 'ask', label: 'Ask' },
  { value: 'watchlist', label: 'Watchlist' },
];
