/** What one click on the watched and list buttons does. `ask` opens the button's prompt, as a hold always does. */
export type OneClick = {
  readonly watch: 'ask' | 'now' | 'released' | 'unknown';
  readonly list: 'ask' | 'watchlist';
};
