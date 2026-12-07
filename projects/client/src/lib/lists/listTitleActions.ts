import { isPrivateList } from './isPrivateList.ts';
import { listProgressHref } from './listProgressHref.ts';
import type { ListView } from './toListView.ts';

/** An icon in the title row. Left without `onclick`, it renders as OG's but is marked unavailable until wired. */
type TitleAction = { readonly onclick?: () => void };

/** The icons on the right of a list page's title row, each set one shown. */
export interface ListTitleActions {
  readonly edit?: TitleAction;
  readonly delete?: TitleAction;
  readonly leave?: TitleAction;
  /** Owner or collaborator: "Manage". */
  readonly manage?: TitleAction;
  /** Signed in: shows progress, or franchises on a movies-only list. */
  readonly progressHref?: string;
  /** Left out on a private list: no one else could open the link. */
  readonly shareUrl?: string;
}

type ListTitleActionsParams = {
  list: Pick<ListView, 'id' | 'kind' | 'ownerSlug' | 'href' | 'pills' | 'shareLink'> & { readonly itemCount?: number };
  viewer: { readonly slug: string } | null;
  isCollaborator: boolean;
  /** og's origin, for the share URL. */
  origin: string;
  /** Known to hold movies and no shows, so progress opens on its franchises. */
  moviesOnly?: boolean;
};

/**
 * Which title row icons the viewer gets: the owner's edit and (personal lists only)
 * delete, a collaborator's "Stop collaborating", share (not on a private list), Manage for whoever can manage, and Progress (its franchises
 * when it's movies only). OG's Copy for everyone else is cut: og doesn't clone other people's lists. Leave is wired;
 * edit/delete/manage remain unimplemented. Subscribe is cut. Lists can't be reported.
 */
export function listTitleActions({
  list,
  viewer,
  isCollaborator,
  origin,
  moviesOnly,
}: ListTitleActionsParams): ListTitleActions {
  const owner = list.kind !== 'official' && viewer?.slug === list.ownerSlug;
  const collaborator = list.kind !== 'official' && !owner && isCollaborator;
  const progressHref = viewer
    ? listProgressHref({ list: { ...list, moviesOnly }, viewerSlug: viewer.slug })
    : undefined;

  return {
    ...(owner && { edit: {} }),
    ...(owner && list.kind === 'personal' && { delete: {} }),
    ...(collaborator && { leave: {} }),
    ...((owner || collaborator) && { manage: {} }),
    ...(progressHref && { progressHref }),
    ...(!isPrivateList(list) && { shareUrl: `${origin}${list.href}` }),
  };
}
