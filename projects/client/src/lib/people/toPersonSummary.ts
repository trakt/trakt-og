import type {
  MovieResponse,
  PeopleMovieCreditsResponse,
  PeopleShowCreditsResponse,
  PersonResponse,
  ShowResponse,
} from '@trakt/api';
import { titleize } from '../components/summary/names.ts';
import { mediaImage } from '../images/mediaImage.ts';
import type { PortraitTitle } from '../images/portraitTitleParams.ts';
import { previewArt } from '../images/previewArt.ts';
import type { KnownForItem } from './knownForSchema.ts';
import type { PersonCredit } from './PersonCredit.ts';
import { personLinks } from './personLinks.ts';
import { toKnownFor } from './toKnownFor.ts';
import { ratingPercent } from '../utils/ratingPercent.ts';
import { parameterize } from '../utils/parameterize.ts';

interface PersonSummaryParams {
  person: PersonResponse;
  movies: PeopleMovieCreditsResponse | null;
  shows: PeopleShowCreditsResponse | null;
  /** `X-Pagination-Item-Count` of the person's lists. */
  listCount: number;
  /** The API's known-for picks. */
  knownFor: readonly KnownForItem[];
  /** 0 to 1, picks the fanart. OG picked one at random on every page view. */
  random: number;
  now: Date;
  /** Heights in feet and inches, not meters. */
  imperial?: boolean;
  /** The cast list they came from, for viewers who see them in character there: the header shows that title. */
  portrait?: PortraitTitle | null;
}

type Media = { type: 'movie'; item: MovieResponse } | { type: 'show'; item: ShowResponse };

/** One API credit before it's grouped: which department, which item, and the characters or jobs. */
type RawCredit = Media & { role: string; names: readonly string[]; episodeCount: number };

/** Every credit in API order: movie cast, movie crew, show cast, show crew. The cast is the "acting" department. */
function rawCredits({ movies, shows }: Pick<PersonSummaryParams, 'movies' | 'shows'>): RawCredit[] {
  const movie = (role: string, names: readonly string[], item: MovieResponse): RawCredit => ({
    type: 'movie',
    item,
    role,
    names,
    episodeCount: 0,
  });
  const show = (role: string, names: readonly string[], item: ShowResponse, episodes?: number | null): RawCredit => ({
    type: 'show',
    item,
    role,
    names,
    episodeCount: episodes ?? 0,
  });

  return [
    ...(movies?.cast ?? []).map((credit) => movie('acting', credit.characters, credit.movie)),
    ...Object.entries(movies?.crew ?? {}).flatMap(([role, crew]) =>
      crew.map((credit) => movie(role, credit.jobs, credit.movie)),
    ),
    ...(shows?.cast ?? []).map((credit) => show('acting', credit.characters, credit.show, credit.episode_count)),
    ...Object.entries(shows?.crew ?? {}).flatMap(([role, crew]) =>
      crew.map((credit) => show(role, credit.jobs, credit.show, credit.episode_count)),
    ),
  ];
}

const sortTitle = (title: string) => title.toLowerCase().replace(/^(the |an |a )/, '');

function toCredit(credit: RawCredit, { now }: Pick<PersonSummaryParams, 'now'>) {
  const date = credit.type === 'movie' ? credit.item.released : credit.item.first_aired;
  const released = !!date && new Date(date) <= now;
  const { item } = credit;
  const airedEpisodes = credit.type === 'show' ? (credit.item.aired_episodes ?? undefined) : undefined;
  const runtime = item.runtime ?? undefined;
  const status = credit.type === 'movie' && !released && item.status ? titleize(item.status) : undefined;

  return {
    type: credit.type,
    id: item.ids.trakt,
    href: `/${credit.type}s/${item.ids.slug}`,
    title: item.title,
    year: item.year ?? undefined,
    image: mediaImage({ type: credit.type, id: item.ids.trakt, slot: 'poster', size: 'thumb' }),
    // Unreleased credits show no rating, whatever the viewer's early-ratings setting.
    rating: released ? (item.rating ?? undefined) : undefined,
    released,
    status,
    episodeCount: credit.episodeCount,
    // API's `credits_characters`, after the uniq it ran over them.
    characters: [...new Set(credit.names.filter(Boolean))].join(', '),
    airedEpisodes,
    runtime,
    sortBy: {
      released: date ?? '3000-01-01',
      title: sortTitle(item.title),
      percentage: ratingPercent(item.rating ?? 0),
      votes: item.votes ?? 0,
      runtime: (runtime ?? 0) * (airedEpisodes ?? 1),
      episodes: credit.episodeCount,
    },
  } satisfies PersonCredit;
}

/**
 * OG's department tabs: one per department, most credits first, each newest first.
 * The API lists a person once per item and department, so there's nothing to merge within a tab.
 */
function departments(credits: readonly RawCredit[], params: Pick<PersonSummaryParams, 'now'>) {
  const roles = [...new Set(credits.map(({ role }) => role))];
  return roles
    .map((role) => ({
      id: parameterize(role),
      label: titleize(role),
      credits: credits
        .filter((credit) => credit.role === role)
        .map((credit) => toCredit(credit, params))
        .toSorted((a, b) => b.sortBy.released.localeCompare(a.sortBy.released)),
    }))
    .toSorted((a, b) => b.credits.length - a.credits.length);
}

// One poster row.
const KNOWN_FOR_LIMIT = 5;

type FanartParams = Pick<PersonSummaryParams, 'person' | 'random'> & {
  /** The Known For row's titles, as `type-id`. */
  known: ReadonlySet<string>;
};

const FANART_CANDIDATES = 5;

/**
 * The header's fanart: a random credit's, from the Known For row when any of it is in the credits, else OG's pick: up
 * to 21 movie and 21 show credits, narrowed to the person's known-for department when any match. Its caption names
 * the pick. The pick's art falls back to the next few credits' in the pool, since any title may lack fanart. A person's own fanart isn't used: it's nearly always a portrait poster, which a wide header crops
 * to a sliver.
 */
function fanart(credits: readonly RawCredit[], { person, random, known }: FanartParams) {
  const ofType = (type: RawCredit['type']) => credits.filter((credit) => credit.type === type).slice(0, 21);
  const candidates = [...ofType('movie'), ...ofType('show')];
  const inDepartment = candidates.filter(({ role }) => role === person.known_for_department);
  // A title once, captioned by the person's own department where they have it (the role played, not "Producer").
  const famous = [
    ...new Map(
      credits
        .filter((credit) => known.has(`${credit.type}-${credit.item.ids.trakt}`))
        .toSorted(
          (a, b) => Number(a.role === person.known_for_department) - Number(b.role === person.known_for_department),
        )
        .map((credit) => [`${credit.type}-${credit.item.ids.trakt}`, credit]),
    ).values(),
  ];
  const pool = [famous, inDepartment, candidates].find((list) => list.length > 0) ?? [];
  const start = Math.floor(random * pool.length);
  const pick = pool.at(start);
  if (!pick) return undefined;
  const image = Array.from({ length: Math.min(FANART_CANDIDATES, pool.length) }, (_, offset) => {
    const { type, item } = pool[(start + offset) % pool.length] ?? pick;
    return { type, id: item.ids.trakt };
  }).reduceRight<string | undefined>(
    (fallback, { type, id }) => mediaImage({ type, id, slot: 'fanart', size: 'full', fallback }),
    undefined,
  );

  return { image, caption: caption(pick) };
}

const caption = (credit: RawCredit) => ({
  characters: [...new Set(credit.names.filter(Boolean))].join(', '),
  role: titleize(credit.role),
  title: credit.item.title,
  year: credit.item.year ?? undefined,
  href: `/${credit.type}s/${credit.item.ids.slug}`,
});

/**
 * The header for the cast list they came from: that title's fanart, captioned by their credit on it, the role they
 * played first. Without fanart it falls back to the usual header's art; without a credit on it, there's none.
 */
function titleFanart(credits: readonly RawCredit[], title: PortraitTitle, fallback: string | undefined) {
  const credit = credits
    .filter(({ type, item }) => type === title.media && item.ids.trakt === title.id)
    .toSorted((a, b) => Number(b.role === 'acting') - Number(a.role === 'acting'))
    .at(0);
  if (!credit) return undefined;
  return {
    image: mediaImage({ type: credit.type, id: title.id, slot: 'fanart', size: 'full', fallback }),
    caption: caption(credit),
  };
}

// Person#age: whole years to today, or to the day they died.
function age(birthday: string, death: string | null | undefined, now: Date) {
  const born = new Date(birthday);
  const end = death ? new Date(death) : now;
  const hadBirthday =
    end.getUTCMonth() > born.getUTCMonth() ||
    (end.getUTCMonth() === born.getUTCMonth() && end.getUTCDate() >= born.getUTCDate());
  return end.getUTCFullYear() - born.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

function gender(value: string | null | undefined) {
  if (!value || value === 'unknown') return undefined;
  return value === 'non_binary' ? 'Non-binary' : titleize(value);
}

/** The API's centimeters as feet and inches (5' 10") or meters (1.79 m). */
function height(cm: number | null | undefined, imperial: boolean) {
  if (!cm) return undefined;
  if (!imperial) return `${(cm / 100).toFixed(2)} m`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}' ${inches % 12}"`;
}

/** Everything the person summary shows, from the loader's API responses. Dates stay ISO; the page formats them. */
export function toPersonSummary(params: PersonSummaryParams) {
  const { person, now } = params;
  const credits = rawCredits(params);
  const tabs = departments(credits, params);
  const known = person.known_for_department ? parameterize(person.known_for_department) : undefined;
  // OG opened the known-for tab, else the first.
  const defaultDepartment = tabs.find(({ id }) => id === known)?.id ?? tabs.at(0)?.id;
  const knownFor = toKnownFor({
    items: params.knownFor,
    departments: tabs,
    department: defaultDepartment,
    limit: KNOWN_FOR_LIMIT,
  });

  const header = fanart(credits, { ...params, known: new Set(knownFor.map(({ type, id }) => `${type}-${id}`)) });

  return {
    updatedAt: person.updated_at ?? null,
    id: person.ids.trakt,
    slug: person.ids.slug,
    href: `/people/${person.ids.slug}`,
    name: person.name,
    headshot: mediaImage({ type: 'person', id: person.ids.trakt, slot: 'headshot', size: 'medium' }),
    preview: previewArt({ type: 'person', id: person.ids.trakt, slot: 'headshot' }),
    /** The API's gender, for the silhouette when there's no headshot. */
    genderId: person.gender ?? undefined,
    fanart: (params.portrait && titleFanart(credits, params.portrait, header?.image)) || header,
    listCount: params.listCount,
    facts: {
      age: person.birthday ? age(person.birthday, person.death, now) : undefined,
      gender: gender(person.gender),
      birthday: person.birthday ?? undefined,
      height: height(person.height, params.imperial ?? false),
      death: person.death ?? undefined,
      birthplace: person.birthplace ?? undefined,
      knownFor: person.known_for_department ? titleize(person.known_for_department) : undefined,
    },
    biography:
      person.biography?.replace('From Wikipedia, the free encyclopedia.', '').replace(/\s+/g, ' ').trim() || null,
    links: personLinks(person),
    departments: tabs,
    defaultDepartment,
    knownFor,
  };
}
