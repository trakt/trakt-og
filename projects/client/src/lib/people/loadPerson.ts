import { redirect } from '@sveltejs/kit';
import { api } from '../api/api.ts';
import { assertOk } from '../api/assertOk.ts';
import { rawApiFetch } from '../api/rawApiFetch.ts';
import type { HeaderUser } from '../components/header/HeaderUser.ts';
import { portraitCandidates } from '../images/castHeadshot.ts';
import { loadPortraitToken } from '../images/loadPortraitToken.ts';
import { loadPrivateNote } from '../notes/loadPrivateNote.ts';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import type { ViewerSettings } from '../settings/ViewerSettings.ts';
import { type KnownForItem, knownForSchema } from './knownForSchema.ts';
import { toBirthday } from './toBirthday.ts';
import { toCreditsQuery } from './toCreditsQuery.ts';
import { toPersonSummary } from './toPersonSummary.ts';
import { okBody } from '../api/okBody.ts';
import { dayIn } from '../utils/dayIn.ts';
import { usesImperial } from '../utils/usesImperial.ts';

type LoadPersonParams = {
  fetch: typeof fetch;
  /** Only for the viewer's private note. */
  token: string | null;
  /** The layout's data, for the viewer's actor-spoiler settings and note dates. */
  parent: () => Promise<{ settings: ViewerSettings | null; user: HeaderUser | null; datePreferences: DatePreferences }>;
  id: string;
  /** The page URL's query: OG's `?sort=`, `?display=` and `?terms=`, so a shared view renders filtered. */
  search: URLSearchParams;
  /** The request's `Accept-Language`, whose region picks the height units. */
  languages?: string | null;
};

/** The API's known-for picks, or none when the call fails, the person has none (a 204) or the body doesn't parse. */
async function knownFor(fetcher: typeof fetch, id: string): Promise<KnownForItem[]> {
  const response = await rawApiFetch({ fetch: fetcher, path: `/people/${id}/known_for` }).catch(() => null);
  if (!response?.ok) return [];
  const parsed = knownForSchema.safeParse(await response.json().catch(() => null));
  return parsed.success ? parsed.data : [];
}

/**
 * Loads `/people/:id` for SSR: the person, the layout data, the movie and show credits, the known-for picks, the list
 * count, the private note and, when a cast list's `?show=` or `?movie=` came along, the portrait token in parallel, with the 404 and canonical redirect checked before the rest is used. Only the note sends the user's token.
 */
export async function loadPerson({ fetch, token, parent, id: requested, search, languages }: LoadPersonParams) {
  const client = api({ fetch });
  const summaryRead = client.people.summary({ params: { id: requested }, query: { extended: 'full,markdown' } });
  const layout = parent();
  const query = toCreditsQuery(search);
  // The extras go by the requested id alongside the summary, not after it; a non-canonical id redirects before they're
  // used. Each resolves to null on failure, and the catch only stops a failed summary leaving them unhandled.
  const id = requested;
  const extras = Promise.all([
    okBody(client.people.movies({ params: { id }, query: { extended: 'full' } })),
    okBody(client.people.shows({ params: { id }, query: { extended: 'full' } })),
    knownFor(fetch, id),
    client.people.lists({ params: { id, type: 'all', sort: 'popular' }, query: { limit: 1 } }).catch(() => null),
    Promise.all([summaryRead, layout]).then(([summary, { user }]) =>
      summary.status === 200
        ? loadPrivateNote({
            fetch,
            token: user ? token : null,
            item: { type: 'person', id: summary.body.ids.trakt, slug: summary.body.ids.slug } as const,
          })
        : null,
    ),
    query.portrait ? layout.then(({ user }) => loadPortraitToken({ fetch, user })) : null,
  ]);
  extras.catch(() => {});

  const [summary, { settings, user, datePreferences }] = await Promise.all([summaryRead, layout]);
  assertOk(summary, 'Person');

  const person = summary.body;
  if (requested !== person.ids.slug) {
    redirect(301, `/people/${person.ids.slug}${search.size > 0 ? `?${search}` : ''}`);
  }
  const notable = { type: 'person', id: person.ids.trakt, slug: person.ids.slug } as const;

  const [movies, shows, picks, lists, note, portraitToken] = await extras;

  const now = new Date();
  // The portraits of them in the cast list they came from, which the headshot opens on.
  const portraits =
    query.portrait && portraitToken
      ? portraitCandidates(person.ids.trakt, { ...query.portrait, token: portraitToken }, 'medium')
      : [];
  const view = toPersonSummary({
    person,
    movies,
    shows,
    knownFor: picks,
    listCount: lists?.status === 200 ? Number(lists.headers.get('x-pagination-item-count')) || 0 : 0,
    random: Math.random(),
    now,
    imperial: usesImperial(languages),
    portrait: portraits.length > 0 ? query.portrait : null,
  });

  return {
    person: view,
    // On their birthday in the viewer's time zone, so it turns at the viewer's midnight.
    birthday: toBirthday({
      birthday: person.birthday,
      death: person.death,
      today: dayIn(now, datePreferences.timeZone),
    }),
    query,
    portraits,
    // OG's `display_actor_episode_counts`.
    hideEpisodeCounts: settings?.browsing?.spoilers?.actors === 'hide',
    privateNotes: {
      item: { ...notable, title: person.name, fanart: view.fanart?.image },
      note,
      signedIn: user !== null,
      datePreferences,
    },
  };
}
