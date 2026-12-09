import { describe, expect, it } from 'vitest';
import type { AboutMember } from './AboutMember.ts';
import { loadAbout } from './loadAbout.ts';
import { createTtlCache } from '../utils/createTtlCache.ts';

const member = { username: 'sean', name: 'Sean', ids: { slug: 'sean', trakt: 1 } };
const heat = { type: 'movie', movie: { title: 'Heat', year: 1995, ids: { trakt: 1, slug: 'heat' } } };

type Seen = { path: string; auth: string | null };

/** The API, refusing any token in `refused`. */
function apiFetch(seen: Seen[], refused: readonly string[] = []): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const auth = request.headers.get('authorization');
    const { pathname } = new URL(request.url);
    seen.push({ path: pathname, auth });
    if (auth && refused.includes(auth)) return Response.json({ error: 'invalid token' }, { status: 401 });
    if (pathname.replace(/\/$/, '') === '/team') return Response.json([{ user: member }]);
    if (pathname.includes('/favorites/')) return Response.json([heat]);
    return Response.json({}, { status: 404 });
  };
}

const pools = () => ({
  signedIn: createTtlCache<AboutMember[]>({ ttlMs: 60_000, retryMs: 1_000 }),
  guest: createTtlCache<AboutMember[]>({ ttlMs: 60_000, retryMs: 1_000 }),
});

const load = (fetch: typeof globalThis.fetch, token: string | null, shared = pools()) =>
  loadAbout({
    fetch,
    token,
    now: 0,
    random: () => 0,
    liveFetch: () => Promise.resolve(new Response(null, { status: 503 })),
    pools: shared,
  });

describe('loadAbout', () => {
  it("should read the team with a signed-in visitor's token, so favorites keep each member's order", async () => {
    const seen: Seen[] = [];
    const { team } = await load(apiFetch(seen), 'abc');
    expect(team.map(({ name }) => name)).toEqual(['Sean']);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(({ auth }) => auth === 'Bearer abc')).toBe(true);
  });

  it('should read the team without a token for a guest', async () => {
    const seen: Seen[] = [];
    await load(apiFetch(seen), null);
    expect(seen.every(({ auth }) => auth === null)).toBe(true);
  });

  it("should never hand a guest the signed-in visitors' copy", async () => {
    const shared = pools();
    await load(apiFetch([]), 'abc', shared);
    const seen: Seen[] = [];
    await load(apiFetch(seen), null, shared);
    expect(seen.some(({ path }) => path.startsWith('/team'))).toBe(true);
    expect(seen.every(({ auth }) => auth === null)).toBe(true);
  });

  it('should fall back to the guest copy when the API refuses the token', async () => {
    const seen: Seen[] = [];
    const { team } = await load(apiFetch(seen, ['Bearer stale']), 'stale');
    expect(team.map(({ name }) => name)).toEqual(['Sean']);
    expect(seen.at(-1)?.auth).toBeNull();
  });
});
