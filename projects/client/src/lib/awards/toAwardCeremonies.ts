import type { DatePreferences } from '../settings/DatePreferences.ts';
import { formatDate } from '../utils/formatDate.ts';
import { type Award, ceremonyRank } from './toAwards.ts';

/** One year of a ceremony on the awards page's rail: its awards, wins first. */
export type AwardCeremonyYear = {
  readonly year: number;
  readonly won: number;
  readonly awards: readonly Award[];
};

/** One ceremony's section on the awards page: its years, newest first, under its name, night and tally. */
export type AwardCeremony = {
  readonly slug: string;
  /** The name people say: "Golden Globes", not the API's "Golden Globe Awards". */
  readonly name: string;
  /** The heading's tag: "March 2, 2025" for one night, "2022 to 2027" across several. */
  readonly when: string;
  readonly won: number;
  readonly count: number;
  readonly years: readonly AwardCeremonyYear[];
};

const SHORT_NAMES: Record<string, string> = {
  'golden-globes': 'Golden Globes',
  emmys: 'Primetime Emmys',
  'emmys-creative-arts': 'Creative Arts Emmys',
};

const wins = (awards: readonly Award[]) => awards.filter(({ won }) => won === true).length;

function when(awards: readonly Award[], order: DatePreferences['order']) {
  const years = awards.map(({ year }) => year);
  const first = awards[0] as Award;
  if (new Set(years).size > 1) return `${Math.min(...years)} to ${Math.max(...years)}`;
  return first.ceremony.heldAt
    ? formatDate(first.ceremony.heldAt, { format: 'LL', order, timeZone: 'UTC' })
    : String(first.year);
}

/**
 * The awards by ceremony, weightiest first, each split into its years, newest first, with the wins ahead of the
 * nominations. The night is a calendar day, so it formats in UTC.
 */
export function toAwardCeremonies(awards: readonly Award[], order: DatePreferences['order']): AwardCeremony[] {
  const slugs = [...new Set(awards.map(({ ceremony }) => ceremony.slug))].sort(
    (a, b) => ceremonyRank(a) - ceremonyRank(b),
  );
  return slugs.map((slug) => {
    const own = awards.filter(({ ceremony }) => ceremony.slug === slug);
    const years = [...new Set(own.map(({ year }) => year))].sort((a, b) => b - a);
    return {
      slug,
      name: SHORT_NAMES[slug] ?? (own[0] as Award).ceremony.name,
      when: when(own, order),
      won: wins(own),
      count: own.length,
      years: years.map((year) => {
        const yearly = own
          .filter((award) => award.year === year)
          .sort((a, b) => Number(b.won === true) - Number(a.won === true));
        return { year, won: wins(yearly), awards: yearly };
      }),
    };
  });
}
