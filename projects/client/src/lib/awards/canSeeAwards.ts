import type { HeaderUser } from '../components/header/HeaderUser.ts';

/** Whether a title's awards show, its tag bar pill and its awards page: directors only, as on trakt-web. */
export function canSeeAwards(user: Pick<HeaderUser, 'isDirector'> | null): boolean {
  return user?.isDirector === true;
}
