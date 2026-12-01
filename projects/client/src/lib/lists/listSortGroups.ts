import { RATING_LABELS } from '../components/rating/ratingPrompt.ts';
import type { ListItemCard } from './toListItemCard.ts';

/** The divider's watermark: an icon by name, or the group's own letter on Title. */
export type ListSortMark = 'letter' | 'added' | 'released' | 'runtime' | 'watched' | 'collected' | 'plays';

/** One piece of the divider's name, some in bold: "December **2025**", "**2h** – **2h 30m**". */
export type ListSortPart = { readonly text: string; readonly bold?: boolean };

export type ListSortGroup = {
  readonly key: string;
  readonly name: readonly ListSortPart[];
  /** The watermark, which a rating group's heart takes the place of. */
  readonly mark?: ListSortMark;
  /** A rating group's heart in the margin: a rating from 1 to 10 tints it, null is an outline for Unrated. */
  readonly heart?: number | null;
};

/** The viewer's own values for the "My" sorts, from their overlay. */
export type ListSortViewer = {
  readonly rating?: number | null;
  readonly watchedAt?: string;
  readonly collectedAt?: string;
  readonly plays?: number;
};

type GroupInput = {
  readonly card: Pick<ListItemCard, 'title' | 'rating' | 'sortFacts'>;
  readonly viewer: ListSortViewer;
  readonly timeZone: string;
  /** Play count bands, from the plays across the list. */
  readonly playBands: readonly PlayBand[];
};

const bold = (text: string): ListSortPart => ({ text, bold: true });
const plain = (text: string): ListSortPart => ({ text });
const DASH = plain(' – ');
const range = (from: string, to: string) => [bold(from), DASH, bold(to)];
const missing = (name: string, extra: Partial<ListSortGroup> = {}): ListSortGroup => ({
  key: 'none',
  name: [bold(name)],
  ...extra,
});

// Each band's floor in minutes, longest first.
const RUNTIME_BANDS = [150, 120, 90, 60, 30, 0] as const;

const ARTICLE = /^(the|a|an)\s+/i;
const isUnknownDate = (at: string) => at.startsWith('1970-01-01');

const hours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ');
};

/** The sort's group by month, in the viewer's zone: "November **2026**". */
function monthGroup(at: string, timeZone: string, mark: ListSortMark): ListSortGroup {
  if (isUnknownDate(at)) return missing('Unknown Date', { key: 'unknown', mark });
  const parts = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone }).formatToParts(
    new Date(at),
  );
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { key: `${part('year')}-${part('month')}`, name: [plain(`${part('month')} `), bold(part('year'))], mark };
}

function titleGroup(title: string): ListSortGroup {
  const first = title.replace(ARTICLE, '').normalize('NFD').charAt(0).toUpperCase();
  const letter = /[A-Z]/.test(first) ? first : '#';
  return { key: letter, name: [bold(letter)], mark: 'letter' };
}

function releasedGroup(released: ListItemCard['sortFacts']['released'], timeZone: string): ListSortGroup {
  if (!released) return missing('TBA', { mark: 'released' });
  const year = released.dateOnly
    ? released.at.slice(0, 4)
    : new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(new Date(released.at));
  return { key: year, name: [bold(year)], mark: 'released' };
}

function runtimeGroup(runtime: number | undefined): ListSortGroup {
  if (!runtime) return missing('Unknown', { mark: 'runtime' });
  const index = RUNTIME_BANDS.findIndex((min) => runtime >= min);
  const floor = RUNTIME_BANDS.at(index) ?? 0;
  const ceiling = RUNTIME_BANDS.at(index - 1);
  const name =
    index === 0
      ? [plain('Over '), bold(hours(floor))]
      : floor === 0
        ? [plain('Under '), bold(hours(ceiling ?? 0))]
        : range(hours(floor), hours(ceiling ?? 0));
  return { key: String(floor), name, mark: 'runtime' };
}

/** Trakt's rating, 0 to 10, as a percentage in bands of ten, each heart in the color of the rating it rounds to. */
function percentageGroup(rating: number | undefined): ListSortGroup {
  if (rating === undefined) return missing('Unrated', { heart: null });
  const floor = Math.min(90, Math.floor(Math.round(rating * 10) / 10) * 10);
  return {
    key: String(floor),
    name: range(`${floor}%`, `${floor === 90 ? 100 : floor + 9}%`),
    heart: floor / 10 + 1,
  };
}

function myRatingGroup(rating: number | null | undefined): ListSortGroup {
  if (!rating) return missing('Unrated', { heart: null });
  return { key: String(rating), name: [bold(String(rating)), plain(` — ${RATING_LABELS[rating]}`)], heart: rating };
}

/** A run of play counts: one count, or from `min` to `max`. */
export type PlayBand = { readonly min: number; readonly max: number };

const MAX_PLAY_BANDS = 6;
const NICE_STEPS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000];

/**
 * Play count bands that fit the list's own counts: one per count when there are few, else equal steps from the
 * lowest count to the highest, at most six.
 */
export function playBands(counts: readonly number[]): readonly PlayBand[] {
  const played = [...new Set(counts.filter((count) => count > 0))].sort((a, b) => a - b);
  if (played.length <= MAX_PLAY_BANDS) return played.map((count) => ({ min: count, max: count }));
  const min = played.at(0) ?? 1;
  const max = played.at(-1) ?? 1;
  const step =
    NICE_STEPS.find((size) => Math.floor(max / size) - Math.floor(min / size) + 1 <= MAX_PLAY_BANDS) ??
    Math.ceil(max / MAX_PLAY_BANDS);
  const first = Math.floor(min / step);
  const last = Math.floor(max / step);
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const floor = (first + index) * step;
    return { min: Math.max(min, floor), max: Math.min(max, floor + step - 1) };
  }).filter(({ min: from, max: to }) => played.some((count) => count >= from && count <= to));
}

function playsGroup(plays: number | undefined, bands: readonly PlayBand[]): ListSortGroup {
  if (!plays) return missing('Not Played', { mark: 'plays' });
  const found = bands.find(({ min, max }) => plays >= min && plays <= max) ?? { min: plays, max: plays };
  const unit = plain(found.max === 1 ? ' play' : ' plays');
  const name =
    found.min === found.max ? [bold(String(found.min)), unit] : [...range(String(found.min), String(found.max)), unit];
  return { key: `${found.min}-${found.max}`, name, mark: 'plays' };
}

const GROUPS: Readonly<Record<string, (input: GroupInput) => ListSortGroup>> = {
  title: ({ card }) => titleGroup(card.sortFacts.title),
  added: ({ card, timeZone }) => monthGroup(card.sortFacts.listedAt, timeZone, 'added'),
  released: ({ card, timeZone }) => releasedGroup(card.sortFacts.released, timeZone),
  runtime: ({ card }) => runtimeGroup(card.sortFacts.runtime),
  percentage: ({ card }) => percentageGroup(card.rating),
  my_rating: ({ viewer }) => myRatingGroup(viewer.rating),
  watched: ({ viewer, timeZone }) =>
    viewer.watchedAt ? monthGroup(viewer.watchedAt, timeZone, 'watched') : missing('Not Watched', { mark: 'watched' }),
  collected: ({ viewer, timeZone }) =>
    viewer.collectedAt
      ? monthGroup(viewer.collectedAt, timeZone, 'collected')
      : missing('Not in Library', { mark: 'collected' }),
  plays: ({ viewer, playBands: bands }) => playsGroup(viewer.plays, bands),
};

/** The sorts a list page divides into groups. */
export const dividesListSort = (by: string) => Object.hasOwn(GROUPS, by);

type GroupCard = GroupInput['card'];

type GroupListCardsParams<T extends GroupCard> = {
  readonly by: string;
  readonly cards: readonly T[];
  readonly viewerOf: (card: T) => ListSortViewer;
  readonly timeZone: string;
  /** Every item the sort runs over, when the page shows a slice of it: the play bands come from all of them. */
  readonly scope?: readonly T[];
};

export type ListSortRun<T> = { readonly group: ListSortGroup; readonly cards: readonly T[] };

/**
 * The cards in runs of the same group, in the order they came, or undefined for a sort that doesn't divide. A group the
 * sort splits up starts a new run.
 */
export function groupListCards<T extends GroupCard>({
  by,
  cards,
  viewerOf,
  timeZone,
  scope = cards,
}: GroupListCardsParams<T>): readonly ListSortRun<T>[] | undefined {
  const groupOf = GROUPS[by];
  if (!groupOf) return undefined;
  const bands = by === 'plays' ? playBands(scope.map((card) => viewerOf(card).plays ?? 0)) : [];
  return cards.reduce<ListSortRun<T>[]>((runs, card) => {
    const group = groupOf({ card, viewer: viewerOf(card), timeZone, playBands: bands });
    const last = runs.at(-1);
    if (!last || last.group.key !== group.key) return [...runs, { group, cards: [card] }];
    return [...runs.slice(0, -1), { group: last.group, cards: [...last.cards, card] }];
  }, []);
}
