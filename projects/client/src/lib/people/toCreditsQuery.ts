import { readPortraitTitle } from '../images/portraitTitleParams.ts';
import { creditHideOptions } from './creditHideOptions.ts';
import { creditSorts } from './creditSorts.ts';
import type { CreditsQuery } from './CreditsQuery.ts';

const readFilters = (list: string | null) =>
  (list ?? '').split(',').flatMap((id) => {
    const option = creditHideOptions.find((option) => option.id === id);
    return option ? [option.id] : [];
  });

/**
 * Reads OG's person query string: `?sort=released,desc&display=movie&terms=walter`. In `sort`, `desc` means the
 * direction arrow is flipped (`people.js:205`), not descending. No `display` means both types.
 */
export function toCreditsQuery(search: URLSearchParams): CreditsQuery {
  const [by, how] = (search.get('sort') ?? '').split(',');
  // A link naming neither type (OG let both toggles go off) shows both, as the Media menu has no empty choice.
  const display = search
    .get('display')
    ?.split(',')
    .filter((type) => ['movie', 'show'].includes(type));
  return {
    fade: readFilters(search.get('fade')),
    hide: readFilters(search.get('hide')),
    sort: creditSorts.find(({ id }) => id === (by === 'popularity' ? 'votes' : by))?.id ?? 'released',
    reversed: how === 'desc',
    terms: search.get('terms') ?? '',
    movies: !display?.length || display.includes('movie'),
    shows: !display?.length || display.includes('show'),
    portrait: readPortraitTitle(search),
  };
}
