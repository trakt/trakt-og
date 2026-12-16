import { formatCount } from '../utils/formatCount.ts';
import type { Award } from './toAwards.ts';

export type AwardTile = {
  readonly kind: 'wins' | 'nominations' | 'ceremonies' | 'people';
  readonly title: string;
  readonly value: string;
};

/**
 * The awards page's tiles: wins, nominations, ceremonies and the people named. People is left out when no award names
 * anyone, as on every show. None without awards.
 */
export function toAwardTiles(awards: readonly Award[]): AwardTile[] {
  if (awards.length === 0) return [];
  const people = new Set(awards.flatMap(({ people }) => people.map(({ id }) => id)));
  return [
    { kind: 'wins', title: 'Wins', value: formatCount(awards.filter(({ won }) => won === true).length) },
    { kind: 'nominations', title: 'Nominations', value: formatCount(awards.length) },
    {
      kind: 'ceremonies',
      title: 'Ceremonies',
      value: formatCount(new Set(awards.map(({ ceremony }) => ceremony.slug)).size),
    },
    ...(people.size > 0 ? [{ kind: 'people' as const, title: 'People', value: formatCount(people.size) }] : []),
  ];
}
