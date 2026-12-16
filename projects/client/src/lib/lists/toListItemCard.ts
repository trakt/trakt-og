import type { SeasonOf } from '../overlay/createOverlay.svelte.ts';
import { episodeNumber } from '../components/media/episodeTags.ts';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import { formatDate } from '../utils/formatDate.ts';
import { formatRuntime } from '../utils/formatRuntime.ts';
import { mediaImage } from '../images/mediaImage.ts';
import { episodeBadge } from '../users/profile/toProfileSummary.ts';
import type { ListItemRow } from './listItemRowsSchema.ts';
import { listItemRuntime } from './toListStats.ts';
import { seasonName } from '../utils/seasonName.ts';
import { cleanupReasonText } from './cleanupReasonText.ts';

type Link = { readonly text: string; readonly href: string };
/** The Trakt rating line: the heart, "72%" and the votes. */
type RatingLine = { readonly rating: number; readonly votes: number; readonly href: string };
export type ListCardLine = Link | RatingLine;

/** One poster on a list page. */
export interface ListItemCard {
  /** The list item's id: unique on the list, where a movie is listed once. */
  readonly key: number;
  readonly type: ListItemRow['type'];
  /** The item's trakt id, for the overlay. */
  readonly id: number;
  readonly href: string;
  readonly title: string;
  /** An episode's "2x04". */
  readonly number?: string;
  /** A season's or episode's show, for its poster's tooltip. */
  readonly showTitle?: string;
  readonly image?: string;
  readonly rank: number;
  /** The Trakt rating, 0 to 10. */
  readonly rating?: number;
  /** Out by now: false locks adding it to history. Left out without a date. */
  readonly released?: boolean;
  readonly airedEpisodes?: number;
  /** A movie's or episode's minutes, so the watched tooltip can total the plays. */
  readonly runtime?: number;
  readonly seasonOf?: SeasonOf;
  readonly episodeBadge?: ReturnType<typeof episodeBadge>;
  /** OG's two lines under the title, `under_title` and `under_title2`. A blank one is a non-breaking space. */
  readonly lines: readonly [ListCardLine, ListCardLine];
  /** Why the watchlist's Clean Up sort flags it, in words: up to two. */
  readonly cleanupReasons?: readonly string[];
  /** The owner's notes on the item, markdown with emoji. */
  readonly notes?: string;
  /** The release date and status the release and airing hides read: a season or episode has no status. */
  readonly release?: { readonly at: string | null; readonly status: string | null };
  /** Minutes the stats bar counts for it: a show or season sums its aired episodes. */
  readonly listRuntime: number;
  /** The notes modal's title band: a show's name over an episode, and the fanart. */
  readonly noteTitle: {
    readonly title: string;
    readonly year?: number;
    readonly show?: string;
    readonly fanart?: string;
  };
  /** What the list's sort dividers group it by: a season's or episode's show title, the sort's runtime and release. */
  readonly sortFacts: SortFacts;
}

type SortFacts = {
  readonly title: string;
  readonly listedAt: string;
  /** A movie's bare date, or an instant to read in the viewer's zone. */
  readonly released?: { readonly at: string; readonly dateOnly: boolean };
  readonly runtime?: number;
};

type Options = { sortBy: string; datePreferences: DatePreferences; now?: Date };

// OG's `under_title = '&nbsp;'`: an empty line keeps every card the same height.
const BLANK = ' ';
const showHref = (slug: string) => `/shows/${slug}`;
// OG's notes modal swapped the fanart's `full` for `thumb` (`lists.js:1352`).
const fanart = (type: 'movie' | 'show', id: number) => mediaImage({ type, id, slot: 'fanart', size: 'thumb' });

type Facts = {
  listedAt: string;
  /** A bare date (a movie's `released`), shown as the day it names. */
  releasedDate?: string | null;
  /** An instant, shown in the viewer's zone. */
  firstAired?: string | null;
  runtime?: number | null;
  /** Left out for people, who have no rating line. OG shows an unrated item as 0%. */
  rating?: number;
  votes?: number | null;
};

/** The line OG put under the title for the sort, or undefined for none. */
function sortLine(sortBy: string, facts: Facts, href: string, datePreferences: DatePreferences) {
  switch (sortBy) {
    case 'added':
      return formatDate(facts.listedAt, { ...datePreferences, time: true });
    case 'released':
      if (facts.releasedDate) return formatDate(facts.releasedDate, { ...datePreferences, timeZone: 'UTC' });
      return facts.firstAired ? formatDate(facts.firstAired, datePreferences) : undefined;
    case 'runtime':
      return facts.runtime ? formatRuntime(facts.runtime) : undefined;
    case 'popularity':
    case 'percentage':
    case 'votes':
      return facts.rating === undefined ? undefined : { rating: facts.rating, votes: facts.votes ?? 0, href };
    default:
      // The external ratings aren't on list items. "My Data" lines come from the viewer's overlay (ListItemPoster).
      return undefined;
  }
}

const text = (value: string | undefined, href: string): Link => ({ text: value ?? BLANK, href });

/**
 * OG's two lines: a season or episode puts its show first, linking to the show, then the sorted line; everything
 * else puts the sorted line first.
 */
function lines({
  top,
  sorted,
  href,
}: {
  top?: Link;
  sorted?: string | RatingLine;
  href: string;
}): readonly [ListCardLine, ListCardLine] {
  const line = (value: string | RatingLine | undefined) => (typeof value === 'object' ? value : text(value, href));
  return top ? [top, line(sorted)] : [line(sorted), text(undefined, href)];
}

/** A list item as a poster card. */
export function toListItemCard(row: ListItemRow, { sortBy, datePreferences, now = new Date() }: Options): ListItemCard {
  // Nothing unreleased shows a rating, on the card or in the votes line.
  const out = (date: string | null | undefined) => !!date && new Date(date) <= now;
  // Out or not, left unknown without a date, so an undated item stays watchable.
  const known = (date: string | null | undefined) => (date ? out(date) : undefined);
  const rated = (rating: number | null | undefined, date: string | null | undefined) =>
    out(date) ? (rating ?? undefined) : undefined;
  const cleanupReasons = (row.cleanup_reasons ?? []).flatMap((reason) => (reason ? [cleanupReasonText(reason)] : []));
  const base = {
    key: row.id,
    rank: row.rank,
    listRuntime: listItemRuntime(row),
    ...(row.notes?.trim() && { notes: row.notes.trim() }),
    ...(cleanupReasons.length > 0 && { cleanupReasons }),
  };
  const sortFacts = (title: string, facts: Pick<Facts, 'releasedDate' | 'firstAired' | 'runtime'> = {}): SortFacts => {
    const at = facts.releasedDate ?? facts.firstAired;
    return {
      title,
      listedAt: row.listed_at,
      ...(at && { released: { at, dateOnly: Boolean(facts.releasedDate) } }),
      ...(facts.runtime && { runtime: facts.runtime }),
    };
  };
  const sorted = (facts: Omit<Facts, 'listedAt'>, href: string) =>
    sortLine(sortBy, { ...facts, listedAt: row.listed_at }, href, datePreferences);

  switch (row.type) {
    case 'movie': {
      const { movie } = row;
      const href = `/movies/${movie.ids.slug}`;
      return {
        ...base,
        type: 'movie',
        id: movie.ids.trakt,
        href,
        title: movie.title,
        image: mediaImage({ type: 'movie', id: movie.ids.trakt, slot: 'poster', size: 'thumb' }),
        rating: rated(movie.rating, movie.released),
        released: known(movie.released),
        runtime: movie.runtime ?? undefined,
        release: { at: movie.released ?? null, status: movie.status ?? null },
        noteTitle: { title: movie.title, year: movie.year ?? undefined, fanart: fanart('movie', movie.ids.trakt) },
        sortFacts: sortFacts(movie.title, { releasedDate: movie.released, runtime: movie.runtime }),
        lines: lines({
          sorted: sorted(
            { ...movie, rating: rated(movie.rating ?? 0, movie.released), releasedDate: movie.released },
            href,
          ),
          href,
        }),
      };
    }
    case 'show': {
      const { show } = row;
      const href = showHref(show.ids.slug);
      return {
        ...base,
        type: 'show',
        id: show.ids.trakt,
        href,
        title: show.title,
        image: mediaImage({ type: 'show', id: show.ids.trakt, slot: 'poster', size: 'thumb' }),
        rating: rated(show.rating, show.first_aired),
        released: known(show.first_aired),
        airedEpisodes: show.aired_episodes ?? undefined,
        release: { at: show.first_aired ?? null, status: show.status ?? null },
        noteTitle: { title: show.title, year: show.year ?? undefined, fanart: fanart('show', show.ids.trakt) },
        sortFacts: sortFacts(show.title, { firstAired: show.first_aired, runtime: show.total_runtime }),
        lines: lines({
          sorted: sorted(
            {
              ...show,
              rating: rated(show.rating ?? 0, show.first_aired),
              firstAired: show.first_aired,
              runtime: show.total_runtime,
            },
            href,
          ),
          href,
        }),
      };
    }
    case 'season': {
      const { show, season } = row;
      const href = `${showHref(show.ids.slug)}/seasons/${season.number}`;
      const name = seasonName(season.number);
      // `item_title(season_title: true)`: a season with its own name reads "2: The Name".
      const title = season.title && season.title !== name ? `${season.number}: ${season.title}` : name;
      return {
        ...base,
        type: 'season',
        id: season.ids.trakt,
        href,
        title,
        showTitle: show.title,
        image: mediaImage({
          type: 'season',
          id: season.ids.trakt,
          slot: 'poster',
          size: 'thumb',
          fallback: mediaImage({ type: 'show', id: show.ids.trakt, slot: 'poster', size: 'thumb' }),
        }),
        rating: rated(season.rating, season.first_aired),
        released: known(season.first_aired),
        release: { at: season.first_aired ?? null, status: null },
        airedEpisodes: season.aired_episodes ?? undefined,
        seasonOf: { show: show.ids.trakt, number: season.number },
        noteTitle: { title: `${show.title}: ${name}`, fanart: fanart('show', show.ids.trakt) },
        sortFacts: sortFacts(show.title, { firstAired: season.first_aired, runtime: season.total_runtime }),
        lines: lines({
          top: { text: show.title, href: showHref(show.ids.slug) },
          sorted: sorted(
            {
              ...season,
              rating: rated(season.rating ?? 0, season.first_aired),
              firstAired: season.first_aired,
              runtime: season.total_runtime,
            },
            href,
          ),
          href,
        }),
      };
    }
    case 'episode': {
      const { show, episode } = row;
      const href = `${showHref(show.ids.slug)}/seasons/${episode.season}/episodes/${episode.number}`;
      return {
        ...base,
        type: 'episode',
        id: episode.ids.trakt,
        href,
        title: episode.title ?? '',
        number: episodeNumber(episode, show.genres),
        showTitle: show.title,
        image: mediaImage({ type: 'show', id: show.ids.trakt, slot: 'poster', size: 'thumb' }),
        rating: rated(episode.rating, episode.first_aired),
        released: known(episode.first_aired),
        release: { at: episode.first_aired ?? null, status: null },
        runtime: episode.runtime ?? show.runtime ?? undefined,
        seasonOf: { show: show.ids.trakt, number: episode.season, episode: episode.number },
        noteTitle: {
          title: `${episodeNumber(episode, show.genres)} ${episode.title ?? ''}`.trim(),
          show: show.title,
          fanart: fanart('show', show.ids.trakt),
        },
        episodeBadge: episodeBadge(episode),
        sortFacts: sortFacts(show.title, { firstAired: episode.first_aired, runtime: episode.runtime ?? show.runtime }),
        lines: lines({
          top: { text: show.title, href: showHref(show.ids.slug) },
          sorted: sorted(
            {
              ...episode,
              rating: rated(episode.rating ?? 0, episode.first_aired),
              firstAired: episode.first_aired,
            },
            href,
          ),
          href,
        }),
      };
    }
    case 'person': {
      const { person } = row;
      const href = `/people/${person.ids.slug}`;
      return {
        ...base,
        type: 'person',
        id: person.ids.trakt,
        href,
        title: person.name,
        image: mediaImage({ type: 'person', id: person.ids.trakt, slot: 'headshot', size: 'thumb' }),
        noteTitle: { title: person.name },
        sortFacts: sortFacts(person.name),
        lines: lines({ sorted: sorted({}, href), href }),
      };
    }
  }
}
