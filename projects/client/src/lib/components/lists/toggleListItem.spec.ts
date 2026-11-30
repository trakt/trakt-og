import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { rawApiFetch } from '../../api/rawApiFetch.ts';
import { createOverlay } from '../../overlay/createOverlay.svelte.ts';
import { emptyListMembership } from '../../overlay/listMembership.ts';
import { toggleListItem } from './toggleListItem.ts';
import type { ListTarget } from './ListTarget.ts';
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
const setup = () => ({
  overlay: createOverlay({
    get: () => Promise.resolve(new Response(null, { status: 503 })),
    storage: { load: () => Promise.resolve([]), save: () => Promise.resolve(), clearExcept: () => Promise.resolve() },
  }),
  target: { type: 'movie', id: 1, title: 'Fight Club' } as ListTarget,
  notify: { success: vi.fn(), error: vi.fn() },
  request: (path: string, body: unknown) => rawApiFetch({ path, init: { method: 'POST', body: JSON.stringify(body) } }),
});
describe('toggleListItem', () => {
  it.each(['movie', 'show', 'season', 'episode'] as const)(
    'should add a %s to watchlist and update unknown overlay state before the response',
    async (type) => {
      const params = setup();
      server.use(
        http.post('https://apiz.trakt.tv/sync/watchlist', async ({ request }) => {
          expect(params.overlay.state(type, 1).watchlisted).toBe(true);
          expect(await request.json()).toEqual({ [`${type}s`]: [{ ids: { trakt: 1 } }] });
          return HttpResponse.json({ added: { [type]: 1 } }, { status: 201 });
        }),
      );
      expect(await toggleListItem({ ...params, target: { ...params.target, type }, list: null, remove: false })).toBe(
        true,
      );
      expect(params.notify.success).toHaveBeenCalled();
    },
  );
  it('should write collaborative list items through their owner and preserve membership in another list', async () => {
    const params = setup();
    params.overlay.patch('listMembership', (data) => data, {
      ...emptyListMembership(),
      season: new Map([[1, [12, 13]]]),
    });
    server.use(
      http.post('https://apiz.trakt.tv/users/friend/lists/12/items/remove', () => {
        expect(params.overlay.state('season', 1).listed).toBe(true);
        return HttpResponse.json({ deleted: { seasons: 1 } });
      }),
    );
    expect(
      await toggleListItem({
        ...params,
        target: { ...params.target, type: 'season' },
        list: { id: 12, owner: 'friend', name: 'Shared', collaboration: true },
        remove: true,
      }),
    ).toBe(true);
    expect(params.overlay.state('season', 1).listed).toBe(true);
  });
  it.each([401, 420, 429, 500])('should roll back rejected %s writes and silence only 429 toasts', async (status) => {
    const params = setup();
    server.use(http.post('https://apiz.trakt.tv/sync/watchlist', () => HttpResponse.json({}, { status })));
    expect(await toggleListItem({ ...params, list: null, remove: false })).toBe(false);
    expect(params.overlay.state('movie', 1).watchlisted).toBeUndefined();
    expect(params.notify.error).toHaveBeenCalledTimes(status === 429 ? 0 : 1);
  });
  it.each([
    ['list_item_limit_reached', '1000', 'me', 'false', 'This list already holds 1,000 items.', false],
    ['list_item_limit_reached', null, 'me', 'false', 'This list already holds the most items.', false],
    [
      'total_list_item_limit_reached',
      '100000',
      'me',
      'true',
      "You've already added 100,000 items to your lists.",
      false,
    ],
    ['total_list_item_limit_reached', '1000', 'me', 'false', "You've already added 1,000 items to your lists.", true],
    [
      'total_list_item_limit_reached',
      '1000',
      'friend',
      'false',
      "This list's owner has already added 1,000 items to their lists.",
      false,
    ],
    ['some_other_limit', '1000', 'me', 'false', "Doh! We couldn't update this list.", false],
  ])(
    'should roll back a %s 420 (limit %s, owner %s, VIP %s) and say why',
    async (error, limit, owner, vip, message, upgrade) => {
      const params = setup();
      server.use(
        http.post(`https://apiz.trakt.tv/users/${owner}/lists/2/items`, () =>
          HttpResponse.json(
            { error },
            { status: 420, headers: { 'X-VIP-User': vip, ...(limit ? { 'X-Account-Limit': limit } : {}) } },
          ),
        ),
      );
      const list = { id: 2, owner, name: 'Faves', collaboration: false };
      expect(await toggleListItem({ ...params, list, viewer: 'me', remove: false })).toBe(false);
      expect(params.overlay.state('movie', 1).listed).toBeFalsy();
      expect(params.notify.error).toHaveBeenCalledWith(
        message,
        upgrade ? expect.objectContaining({ label: 'Upgrade' }) : undefined,
      );
    },
  );
  it.each([
    ['false', '500', 'Your watchlist already holds 500 items.', true],
    ['true', '5000', 'Your watchlist already holds 5,000 items.', false],
  ])('should roll back a watchlist 420 (VIP %s) and say it is full', async (vip, limit, message, upgrade) => {
    const params = setup();
    server.use(
      http.post('https://apiz.trakt.tv/sync/watchlist', () =>
        HttpResponse.json(
          { error: 'list_item_limit_reached' },
          { status: 420, headers: { 'X-VIP-User': vip, 'X-Account-Limit': limit } },
        ),
      ),
    );
    expect(await toggleListItem({ ...params, list: null, viewer: 'me', remove: false })).toBe(false);
    expect(params.overlay.state('movie', 1).watchlisted).toBeUndefined();
    expect(params.notify.error).toHaveBeenCalledWith(
      message,
      upgrade ? expect.objectContaining({ label: 'Upgrade' }) : undefined,
    );
  });
  it('should open VIP credited to lists from the Upgrade button', async () => {
    const params = setup();
    const open = vi.fn();
    vi.stubGlobal('open', open);
    server.use(
      http.post('https://apiz.trakt.tv/users/me/lists/2/items', () =>
        HttpResponse.json(
          { error: 'total_list_item_limit_reached' },
          { status: 420, headers: { 'X-VIP-User': 'false', 'X-Account-Limit': '1000' } },
        ),
      ),
    );
    const list = { id: 2, owner: 'me', name: 'Faves', collaboration: false };
    await toggleListItem({ ...params, list, viewer: 'me', remove: false });
    params.notify.error.mock.calls[0]?.[1]?.run();
    expect(open).toHaveBeenCalledWith(expect.stringContaining('/vip?source=lists'), '_blank', 'noopener');
    vi.unstubAllGlobals();
  });
  it('should roll back malformed and not-found success bodies', async () => {
    const params = setup();
    for (const body of [null, { not_found: { movies: [{ ids: { trakt: 1 } }] } }]) {
      server.use(http.post('https://apiz.trakt.tv/sync/watchlist', () => HttpResponse.json(body, { status: 201 })));
      expect(await toggleListItem({ ...params, list: null, remove: false })).toBe(false);
      expect(params.overlay.state('movie', 1).watchlisted).toBeUndefined();
    }
  });
  it('should remove an item from the final personal list', async () => {
    const params = setup();
    server.use(
      http.post('https://apiz.trakt.tv/users/me/lists/2/items/remove', () =>
        HttpResponse.json({ deleted: { movies: 1 } }),
      ),
    );
    params.overlay.patch('listMembership', (data) => data, { ...emptyListMembership(), movie: new Map([[1, [2]]]) });
    expect(
      await toggleListItem({
        ...params,
        list: { id: 2, owner: 'me', name: 'Faves', collaboration: false },
        remove: true,
      }),
    ).toBe(true);
    expect(params.overlay.state('movie', 1).listed).toBe(false);
  });

  it('should name a list the slice does not know yet once the item is added to it', async () => {
    const params = setup();
    server.use(
      http.post('https://apiz.trakt.tv/users/me/lists/3/items', () => HttpResponse.json({ added: { movies: 1 } })),
    );
    expect(
      await toggleListItem({
        ...params,
        list: { id: 3, owner: 'me', name: 'New', collaboration: false },
        remove: false,
      }),
    ).toBe(true);
    expect(params.overlay.state('movie', 1).lists).toEqual([{ id: 3, name: 'New', collaboration: false }]);
  });
});
