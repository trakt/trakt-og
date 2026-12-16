import { type Award, CEREMONY_ORDER, ceremonyRank } from './toAwards.ts';

/** The tag bar's awards part: an optional bold count, then the words. "2" + "Oscars", "Oscar nominee". */
export type AwardPill = {
  readonly count: number | null;
  readonly text: string;
  /** Lit for a win; a title with only nominations gets the muted part. */
  readonly won: boolean;
  /** The tooltip's totals: 2 wins, 5 nominations. */
  readonly wins: number;
  readonly nominations: number;
};

const NAMES: Record<(typeof CEREMONY_ORDER)[number] | 'other', readonly [one: string, other: string]> = {
  oscars: ['Oscar', 'Oscars'],
  'golden-globes': ['Golden Globe', 'Golden Globes'],
  emmys: ['Emmy', 'Emmys'],
  'emmys-creative-arts': ['Creative Arts Emmy', 'Creative Arts Emmys'],
  cannes: ['Cannes', 'Cannes'],
  venice: ['Venice', 'Venice'],
  berlin: ['Berlinale', 'Berlinale'],
  other: ['Award', 'Awards'],
};

const FESTIVALS = new Set(['cannes', 'venice', 'berlin']);

const names = (slug: string) => NAMES[slug as keyof typeof NAMES] ?? NAMES.other;

type Label = Omit<AwardPill, 'wins' | 'nominations'>;

const nominations = (slug: string, count: number): Label =>
  count === 1
    ? { count: null, text: `${names(slug)[0]} nominee`, won: false }
    : { count, text: `${names(slug)[0]} nominations`, won: false };

const wins = (slug: string, count: number): Label =>
  count === 1 || FESTIVALS.has(slug)
    ? { count: null, text: `${names(slug)[0]} winner`, won: true }
    : { count, text: names(slug)[1], won: true };

/**
 * The headline award, by trakt-web's rules: a ceremony still to name its winners leads, then the weightiest ceremony
 * with a win ("2 Oscars", "Oscar winner"), then the weightiest with nominations ("4 Emmy nominations"). A festival win
 * reads "Cannes winner" whatever the prize. Null without awards.
 */
export function toAwardPill(awards: readonly Award[]): AwardPill | null {
  if (awards.length === 0) return null;
  const ceremonies = [...new Set(awards.map(({ ceremony }) => ceremony.slug))].sort(
    (a, b) => ceremonyRank(a) - ceremonyRank(b),
  );
  const at = (slug: string) => awards.filter(({ ceremony }) => ceremony.slug === slug);
  const pending = ceremonies.find((slug) => at(slug).some(({ won }) => won === null));
  const winning = ceremonies.find((slug) => at(slug).some(({ won }) => won === true));
  const first = ceremonies[0] as string;

  const pill = pending
    ? nominations(pending, at(pending).filter(({ won }) => won === null).length)
    : winning
      ? wins(winning, at(winning).filter(({ won }) => won === true).length)
      : nominations(first, at(first).length);

  return { ...pill, wins: awards.filter(({ won }) => won === true).length, nominations: awards.length };
}
