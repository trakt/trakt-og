import { isAvailableLocale } from './isAvailableLocale.ts';
import { resolveLocaleSetting } from './resolveLocaleSetting.ts';

type ResolveLocaleActionProps = {
  saved: string | null | undefined;
  active: string;
  isAuthorized: boolean;
};

/**
 * Decides the single locale reconciliation to run once the viewer's settings load:
 *
 * - `apply`: a saved account locale differs from the active one (a fresh, cookieless session fell back to
 *   Accept-Language), so apply it and persist it. This is the cross-device sync mechanism.
 * - `backfill`: an authorized viewer has no saved locale yet, so persist the active one to reflect what they are
 *   actually served.
 * - `none`: nothing to do.
 */
export function resolveLocaleAction({ saved, active, isAuthorized }: ResolveLocaleActionProps) {
  const toApply = resolveLocaleSetting({ saved, active });
  if (toApply) {
    return { type: 'apply', value: toApply } as const;
  }

  if (isAuthorized && !saved && isAvailableLocale(active)) {
    return { type: 'backfill', value: active } as const;
  }

  return { type: 'none' } as const;
}
