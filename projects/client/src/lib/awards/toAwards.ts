import type { AwardRow } from './awardsSchema.ts';

export type AwardPerson = { readonly id: number; readonly slug: string; readonly name: string };

/** One category at one ceremony: "Best Sound" at the 97th Academy Awards, with everyone named on it. */
export type Award = {
  readonly key: string;
  /** Without the ceremony's prefix: "Best Sound", not "Academy Award for Best Sound". */
  readonly category: string;
  readonly ceremony: {
    readonly slug: string;
    readonly name: string;
    readonly edition: number | null;
    /** The night itself, a calendar day: "2025-03-02". */
    readonly heldAt: string | null;
  };
  readonly year: number;
  /** Null until the ceremony names its winners. */
  readonly won: boolean | null;
  /** Empty when the award goes to the title itself: a best picture, any show's. */
  readonly people: readonly AwardPerson[];
};

/** The ceremonies by weight, the way trakt-web orders them; any other ceremony comes after. */
export const CEREMONY_ORDER = [
  'oscars',
  'golden-globes',
  'emmys',
  'emmys-creative-arts',
  'cannes',
  'venice',
  'berlin',
] as const;

const AWARD_PREFIX = /^.*?\bAwards? for /;

export const ceremonyRank = (slug: string) => {
  const rank = CEREMONY_ORDER.indexOf(slug as (typeof CEREMONY_ORDER)[number]);
  return rank === -1 ? CEREMONY_ORDER.length : rank;
};

const categoryName = (name: string) => name.replace(AWARD_PREFIX, '') || name;

/**
 * The API's rows, one per category and person, as one award per category, newest year first and then by ceremony.
 * The API sometimes marks only some of a category's winners as winning, so one winner wins the category for everyone
 * on it.
 */
export function toAwards(rows: readonly AwardRow[]): Award[] {
  const awards = new Map<string, { row: AwardRow; results: (boolean | null)[]; people: AwardPerson[] }>();
  for (const row of rows) {
    const key = `${row.ceremony.slug}-${row.year}-${row.award.slug}`;
    const award = awards.get(key) ?? { row, results: [], people: [] };
    award.results.push(row.won);
    if (row.person && !award.people.some(({ id }) => id === row.person?.ids.trakt)) {
      award.people.push({ id: row.person.ids.trakt, slug: row.person.ids.slug, name: row.person.name });
    }
    awards.set(key, award);
  }

  return [...awards]
    .map(([key, { row, results, people }]) => ({
      key,
      category: categoryName(row.award.name),
      ceremony: {
        slug: row.ceremony.slug,
        name: row.ceremony.name,
        edition: row.ceremony.edition ?? null,
        heldAt: row.ceremony.held_at ?? null,
      },
      year: row.year,
      won: results.includes(true) ? true : results.includes(null) ? null : false,
      people,
    }))
    .sort((a, b) => b.year - a.year || ceremonyRank(a.ceremony.slug) - ceremonyRank(b.ceremony.slug));
}
