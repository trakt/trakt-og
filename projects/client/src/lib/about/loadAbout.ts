import { createTtlCache } from '../utils/createTtlCache.ts';
import { type KeyedCache, sharedCache } from '../utils/sharedCache.ts';
import type { AboutMember } from './AboutMember.ts';
import { aboutTeamSchema } from './aboutTeamSchema.ts';
import { fetchAboutTeam } from './fetchAboutTeam.ts';
import { loadAboutGithub } from './github/loadAboutGithub.ts';
import { pickAboutTeam } from './pickAboutTeam.ts';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// The team and their favorites change rarely, and reading them takes two calls a member, so each data center reads
// them twice a day and a worker holds its copy for an hour.
const TEAM_SECONDS = 12 * 60 * 60;
// Read without a token, the API sends each member's newest favorites instead of their own order, so signed-in visitors
// share a copy read with a token and guests keep their own.
const teamCaches = {
  signedIn: createTtlCache<AboutMember[]>({ ttlMs: HOUR_MS, retryMs: 5 * MINUTE_MS }),
  guest: createTtlCache<AboutMember[]>({ ttlMs: HOUR_MS, retryMs: 5 * MINUTE_MS }),
};

interface LoadAboutParams {
  fetch: typeof globalThis.fetch;
  /** The visitor's token, or null when signed out. */
  token: string | null;
  now: number;
  /** `Math.random`, for each visit's shuffle of the team's favorites. */
  random: () => number;
  /** The data center's cache, `edgeCache()`; without one each worker reads the team itself. */
  cache?: KeyedCache;
  /** The request's origin, which the shared cache's keys live under. */
  origin?: string;
  /** The streamed GitHub read uses a fetch without SvelteKit's completed-load dependency tracker. */
  liveFetch?: typeof globalThis.fetch;
  /** The `GITHUB_TOKEN` Worker secret, for GitHub's higher rate limit. */
  githubToken?: string;
  /** Tests pass fresh caches; the page shares one pair per worker. */
  pools?: typeof teamCaches;
}

/**
 * `/about`: the Trakt team with their favorites, and the repo's GitHub numbers, issues and commits streaming in after.
 * `today` is UTC, like GitHub's commit days. Nothing failing is an error; its section just stays out.
 */
export async function loadAbout({
  fetch,
  token,
  now,
  random,
  cache,
  origin = 'https://og.trakt.tv',
  liveFetch = fetch,
  githubToken,
  pools = teamCaches,
}: LoadAboutParams) {
  const readTeam = (viewer: string | null) => () =>
    sharedCache({
      cache,
      ttlSeconds: TEAM_SECONDS,
      key: `${origin}/_cache/about/team${viewer ? '' : '-guest'}`,
      parse: (value) => aboutTeamSchema.safeParse(value).data ?? null,
      load: () => fetchAboutTeam(fetch, viewer),
    });
  const guestTeam = () => pools.guest({ now, load: readTeam(null) });

  // Streamed, so a cache miss never holds up the page.
  const github = loadAboutGithub({ fetch: liveFetch, now, cache, origin, token: githubToken });

  const team = await (token ? pools.signedIn({ now, load: readTeam(token) }).catch(guestTeam) : guestTeam()).catch(
    (): AboutMember[] => [],
  );

  return {
    team: pickAboutTeam({ team, random }),
    github,
    today: new Date(now).toISOString().slice(0, 10),
  };
}
