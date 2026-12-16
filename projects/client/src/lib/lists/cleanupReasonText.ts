import type { CleanupReason } from './listItemRowsSchema.ts';

const MINUTES_PER_DAY = 24 * 60;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A Clean Up reason in words, as trakt-web says it: "Canceled after 2 seasons", "Rated 54% on Trakt". */
export function cleanupReasonText(reason: CleanupReason): string {
  switch (reason.type) {
    case 'ended':
      return `${reason.status === 'canceled' ? 'Canceled' : 'Ended'} after ${count(reason.seasons, 'season', 'seasons')}`;
    case 'rating':
      return `Rated ${Math.round(reason.rating * 10)}% on Trakt`;
    case 'taste':
      return 'Not your usual taste';
    case 'age':
      return `On your list ${count(reason.years, 'year', 'years')}`;
    case 'runtime':
      return `${count(Math.floor(reason.minutes / MINUTES_PER_DAY), 'day', 'days')} of runtime`;
  }
}
