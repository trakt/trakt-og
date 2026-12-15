import type { HeaderUser } from '../components/header/HeaderUser.ts';

/** Whether cast cards show actors in character: VIPs, and directors. */
export function canSeePortraits(user: Pick<HeaderUser, 'isVip' | 'isDirector'> | null): boolean {
  return user?.isVip === true || user?.isDirector === true;
}
