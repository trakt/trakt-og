import { describe, expect, it } from 'vitest';
import { loadMovie } from '../movies/loadMovie.ts';
import { loadShowData } from '../shows/loadShow.ts';

const empty = { free: [], subscription: [], cable: [], purchase: [], cinema: [] };
const tile = (source: string) => ({ source, link: 'watchnow.trakt.tv/watchnow/1', uhd: false, prices: {} });
const services: Record<string, string> = { us: 'netflix', de: 'joyn' };

type Layout = Awaited<ReturnType<Parameters<typeof loadMovie>[0]['parent']>>;
type Viewer = { user: Layout['user']; settings: Layout['settings'] };

const guest: Viewer = { user: null, settings: null };
const member: Viewer = { user: { slug: 'kim', isDirector: false } as Layout['user'], settings: null };
const german: Viewer = { ...member, settings: { browsing: { watchnow: { country: 'DE' } } } as Layout['settings'] };

function api(kind: 'movies' | 'shows') {
  const item = `/${kind}/slug`;
  const paths: string[] = [];
  const answer = (pathname: string): unknown => {
    if (pathname === item) return { title: 'Title', year: 2000, ids: { trakt: 1, slug: 'slug' } };
    if (pathname === `${item}/seasons`) return [];
    if (pathname.startsWith('/v3/media/')) return { guide: [{ category: 'violence', severity: 'MILD' }] };
    const offers = pathname.match(/watchnow\/(\w\w)$/)?.[1];
    if (offers && pathname.startsWith(item))
      return { [offers]: { ...empty, subscription: [tile(services[offers] ?? '')] } };
    const sources = pathname.match(/^\/watchnow\/sources\/(\w\w)$/)?.[1];
    if (sources) {
      const name = services[sources] ?? '';
      return [{ [sources]: [{ source: name, name, color: '#000', images: {} }] }];
    }
    const ranked = pathname.match(/watchnow\/favorites\/(\w\w)$/)?.[1];
    if (ranked) return [`${ranked}-${services[ranked]}`];
    return null;
  };
  const fetcher: typeof fetch = (input, init) => {
    const { pathname } = new URL(new Request(input, init).url);
    paths.push(pathname);
    const body = answer(pathname);
    return Promise.resolve(Response.json(body, { status: body === null ? 404 : 200 }));
  };
  return { fetcher, paths };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const datePreferences = { order: 'ymd' as const, hour24: false, timeZone: 'UTC', weekStartDay: 0 as const };

function startLoad(kind: 'movies' | 'shows', viewer: Viewer, token: string | null) {
  const { fetcher, paths } = api(kind);
  let release = () => {};
  const layout = new Promise<void>((resolve) => (release = resolve)).then(() => ({ ...viewer, datePreferences }));
  const params = { fetch: fetcher, token, id: 'slug', parent: () => layout };
  const result = kind === 'movies' ? loadMovie(params) : loadShowData(params);
  return { paths, release, result, startedBeforeLayout: async () => (await settle(), [...paths]) };
}

describe.each(['movies', 'shows'] as const)('%s with a slow settings read', (kind) => {
  const guide = (paths: string[]) => paths.filter((path) => path.startsWith('/v3/media/'));
  const offers = (paths: string[]) => paths.filter((path) => /\/watchnow\/(us|de)$/.test(path));

  it('should start where to watch and the parental guide before the layout answers', async () => {
    const run = startLoad(kind, member, 'abc');
    const before = await run.startedBeforeLayout();
    expect(offers(before)).toEqual([`/${kind}/slug/watchnow/us`]);
    expect(guide(before)).toHaveLength(1);

    run.release();
    const data = await run.result;
    expect(run.paths.slice(before.length).filter((path) => path !== `/${kind}/slug/watchnow/us`)).toEqual([]);
    expect(data.parentalGuide).toEqual([{ category: 'violence', level: 1 }]);
    expect(data.watchNow.tiles.map(({ name }) => name)).toEqual(['netflix']);
  });

  it("should read the viewer's own country again when it isn't the default", async () => {
    const run = startLoad(kind, german, 'abc');
    run.release();
    const data = await run.result;

    expect(offers(run.paths)).toContain(`/${kind}/slug/watchnow/de`);
    expect(data.watchNow.tiles.map(({ name }) => name)).toEqual(['joyn']);
  });

  it('should drop a guide read for a token the layout says is stale', async () => {
    const run = startLoad(kind, guest, 'stale');
    const before = await run.startedBeforeLayout();
    expect(guide(before)).toHaveLength(1);

    run.release();
    expect((await run.result).parentalGuide).toEqual([]);
  });

  it('should not read a guide for a guest', async () => {
    const run = startLoad(kind, guest, null);
    run.release();
    await run.result;

    expect(guide(run.paths)).toEqual([]);
  });

  it('should leave the portrait token to the layout, which says who may see portraits', async () => {
    const run = startLoad(kind, member, 'abc');
    expect(await run.startedBeforeLayout()).not.toContain('/portraits/token');
  });
});
