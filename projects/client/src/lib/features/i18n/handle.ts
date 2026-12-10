import { overwriteServerAsyncLocalStorage } from '#lib/paraglide/runtime.js';
import type { RequestEvent } from '@sveltejs/kit';
import { AsyncLocalStorage } from 'node:async_hooks';
import { LOCALE_COOKIE_NAME } from './constants.ts';
import { type AvailableLocale, defaultLocale, getPreferredLocale, setLocale } from './index.ts';
import { LocaleEndpoint } from './LocaleEndpoint.ts';

export const LANG_PLACEHOLDER = '"%paraglide.lang%"';
export const DIR_PLACEHOLDER = '"%paraglide.textDirection%"';

const MAX_AGE_SECONDS = 60 * 60 * 24 * 365 * 5;

// Cloudflare reuses one isolate across concurrent requests, so paraglide's shared global can leak one request's
// locale into another's SSR render. Per-request AsyncLocalStorage isolates it; `getLocale()` reads the store first.
const localeStorage = new AsyncLocalStorage<{ locale?: AvailableLocale }>();
overwriteServerAsyncLocalStorage(localeStorage);

function isLocaleBody(value: unknown): value is { locale: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'locale' in value &&
    typeof (value as { locale?: unknown }).locale === 'string' &&
    (value as { locale: string }).locale.length > 0
  );
}

/**
 * Answers a `POST /_features/locale/set` before routing and stores the sanitized locale in the cookie. Returns null
 * for every other request so the handle can carry on.
 */
export async function handleLocaleEndpoint(event: RequestEvent): Promise<Response | null> {
  if (!event.url.pathname.startsWith(LocaleEndpoint.Set)) return null;
  if (event.request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { allow: 'POST' } });
  }

  const body: unknown = await event.request.json().catch(() => null);
  if (!isLocaleBody(body)) return new Response(null, { status: 400 });

  const locale = setLocale(body.locale);

  return new Response(locale, {
    headers: {
      'Set-Cookie': event.cookies.serialize(LOCALE_COOKIE_NAME, locale, {
        httpOnly: true,
        secure: event.url.protocol === 'https:',
        maxAge: MAX_AGE_SECONDS,
        path: '/',
      }),
    },
  });
}

/**
 * The locale this request renders in: the cookie, else the browser's Accept-Language. Bots render the default locale,
 * since their responses are cached under a locale-blind key.
 */
export function localeForRequest(event: RequestEvent): AvailableLocale {
  if (event.locals.crawler?.bot) {
    return setLocale(defaultLocale);
  }

  const cookie = event.cookies.get(LOCALE_COOKIE_NAME);
  return cookie ? setLocale(cookie) : getPreferredLocale(event.request.headers);
}

/** Runs `resolve` with the request's locale bound to AsyncLocalStorage, so nested SSR renders read it. */
export function runWithLocale(locale: AvailableLocale, resolve: () => Promise<Response>): Promise<Response> {
  return localeStorage.run({ locale }, resolve);
}
