import type { Collaborator } from '../users/lists/Collaborator.ts';
import { readListDividers, readListFilters } from './readListFilters.ts';
import { loadListFilterSources } from './loadListFilterSources.ts';
import type { ViewerSettings } from '../settings/ViewerSettings.ts';
import { api } from '../api/api.ts';
import type { HeaderUser } from '../components/header/HeaderUser.ts';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import type { ProfileUser } from '../users/ProfileUser.ts';
import { fetchListItems, loadListItems, urlListSort, usedListSort } from './loadListItems.ts';
import type { ListSort } from './resolveListSort.ts';
import { type BuiltInListKind, toBuiltInListView } from './toBuiltInListView.ts';
import { toListQuery } from './toListQuery.ts';
import { canonicalRedirect } from '../routing/canonicalRedirect.ts';
import { visitorDepth } from '../api/visitorDepth.ts';

type Params = {
  cookies?: { get: (name: string) => string | undefined };
  fetch: typeof globalThis.fetch;
  locals: { token: string | null };
  /** OG's `/:type` segment, which it dropped for HTML: it 301s to the bare list, which opens on All Types. */
  params: { id: string; type?: string };
  url: URL;
  parent: () => Promise<{
    profile: ProfileUser;
    user: HeaderUser | null;
    settings?: ViewerSettings | null;
    datePreferences: DatePreferences;
  }>;
  kind: BuiltInListKind;
};

type ListComments = { id: number | null; count: number };

/** The list's id and comment count, from the headers of one comment. Neither is worth failing the page over. */
async function fetchListComments({
  fetch,
  token,
  id,
  kind,
}: {
  fetch: typeof globalThis.fetch;
  token: string | null;
  id: string;
  kind: BuiltInListKind;
}): Promise<ListComments> {
  const none = { id: null, count: 0 };
  const response = await api({ fetch, token })
    .users[kind].comments({ params: { id, sort: 'newest' }, query: { page: 1, limit: 1 } })
    .catch(() => null);
  if (response?.status !== 200) return none;
  const listId = Number(response.headers.get('x-list-id'));
  return {
    id: listId > 0 ? listId : null,
    count: Number(response.headers.get('x-pagination-item-count')) || 0,
  };
}

// The list's default sort, as the worker applied it to a request that didn't name one.
function defaultSort(headers: Headers): ListSort {
  const used = usedListSort(headers);
  return { by: used.by || 'rank', how: used.how === 'desc' ? 'desc' : 'asc' };
}

/**
 * `/users/:id/watchlist` and `/users/:id/favorites`:
 * the same list page as a personal list, over `/users/:id/{watchlist,favorites}/:type/:sort_by/:sort_how`. There's no
 * list object to read, so the page builds one from the items' default sort and the comments' headers.
 * A signed-in viewer reads the items with their token, so the API doesn't cap them to the list's newest items; signed
 * out, they read without one alongside the frame's load.
 */
export async function loadBuiltInList({ fetch, locals, params, url, parent, cookies, kind }: Params) {
  const initialQuery = toListQuery(url.searchParams);
  const base = `/users/${encodeURIComponent(params.id)}/${kind}`;
  const token = locals.token;
  const urlSort = urlListSort(initialQuery);
  const anonymousRead = () => fetchListItems({ fetch, token: null, base, query: initialQuery, sort: urlSort });

  const [anonymousItems, anonymousComments, { profile, user, datePreferences, settings }] = await Promise.all([
    token ? null : anonymousRead(),
    fetchListComments({ fetch, token: null, id: params.id, kind }),
    parent(),
  ]);
  canonicalRedirect({ requested: params.type === undefined ? base : `${base}/${params.type}`, canonical: base, url });
  const fadeHide = readListFilters({
    search: url.searchParams,
    cookies,
    scope: kind,
    kind: kind,
    types: initialQuery.types,
    isSelf: user?.slug === profile.slug,
  });
  const query = { ...initialQuery, hide: fadeHide.hide };
  const shell = { kind, query, fadeHide, dividers: readListDividers(cookies), datePreferences };
  if (profile.isLocked) return { ...shell, list: null };

  // A private profile's comments answer the token only, and the owner's own reads skip the worker's cache, so a note,
  // reorder or removal shows on the next load.
  const commentsNeedToken = (profile.isPrivate || user?.slug === profile.slug) && Boolean(token);
  const [viewerItems, comments] = await Promise.all([
    token ? fetchListItems({ fetch, token, base, query, sort: urlSort }) : null,
    commentsNeedToken ? fetchListComments({ fetch, token, id: params.id, kind }) : anonymousComments,
  ]);
  // A stale token reads again without it: the server never refreshes, the browser does.
  const viewerFirst = viewerItems !== null && viewerItems.status !== 401;
  const first = viewerFirst ? viewerItems : (anonymousItems ?? (await anonymousRead()));
  // With a sort in the URL, only its direction can fall back, and the request already sent `asc`.
  const fallback: ListSort = urlSort ? { by: 'rank', how: 'asc' } : defaultSort(first.headers);
  const [items, filterSources] = await Promise.all([
    loadListItems({
      fetch,
      token,
      base,
      query,
      first,
      firstHasToken: viewerFirst,
      fallback,
      needsToken: viewerFirst,
      ownerIsVip: Boolean(profile.vip),
      viewerSignedIn: user !== null,
      picks: kind === 'watchlist' && Boolean(profile.vip) && user?.slug === profile.slug,
      datePreferences,
    }),
    loadListFilterSources({ fetch, watchnow: query.watchnow, settings }),
  ]);
  const list = toBuiltInListView({
    kind,
    profile,
    id: comments.id,
    commentCount: comments.count,
    itemCount: items.total,
    sort: fallback,
  });

  return {
    ...shell,
    list,
    ...items,
    filterSources,
    // Someone else's list read without a token: the API sends only its newest items.
    depth: visitorDepth(first.headers),
    // A non-VIP owner's watchlist offers the picks as a way to VIP.
    pickUpsell: kind === 'watchlist' && !profile.vip && user?.slug === profile.slug,
    collaborators: [] as readonly Collaborator[],
    isCollaborator: false,
  };
}
