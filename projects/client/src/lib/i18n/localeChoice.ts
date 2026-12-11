import { isLocale, type Locale } from '#lib/paraglide/runtime.js';

/** A language picked in the profile menu's settings, or Auto for the browser's. */
export type LocaleChoice = Locale | 'auto';

const COOKIE = 'og-locale';
const PARAM = 'og-locale';
/** Browsers cap a cookie's lifetime at 400 days. */
const MAX_AGE = 400 * 86_400;

/** The picked language from a `Cookie` header or `document.cookie`, if it's one og has. */
function read(cookies: string | null | undefined): Locale | undefined {
  const entry = cookies?.split(/;\s*/).find((pair) => pair.startsWith(`${COOKIE}=`));
  const value = entry?.slice(COOKIE.length + 1);
  return value && isLocale(value) ? value : undefined;
}

/**
 * A request's picked language: the one `/api/locale` just redirected with (`?og-locale=`), else the cookie's. Safari
 * can send the page load right after a pick with the old cookie, so that one load goes by the URL instead.
 */
function fromRequest(request: Request): LocaleChoice {
  const picked = new URL(request.url).searchParams.get(PARAM);
  if (picked === 'auto' || (picked && isLocale(picked))) return picked;
  return read(request.headers.get('cookie')) ?? 'auto';
}

/**
 * The per-browser language override, set by `/api/locale`. Auto drops the cookie, so the server goes back to the
 * browser's language. It stays off the account, whose `browsing.locale` trakt-web owns.
 */
export const localeChoice = {
  COOKIE,
  PARAM,
  MAX_AGE,
  read,
  fromRequest,
  /** In the browser: post the choice, which comes back as this page in the new language. */
  submit(choice: LocaleChoice): void {
    const form = Object.assign(document.createElement('form'), { method: 'POST', action: '/api/locale' });
    const fields = { locale: choice, back: `${location.pathname}${location.search}${location.hash}` };
    for (const [name, value] of Object.entries(fields)) {
      form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }));
    }
    document.body.append(form);
    form.submit();
  },
};
