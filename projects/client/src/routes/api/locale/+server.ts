import { localeChoice } from '#lib/i18n/localeChoice.ts';
import { isLocale } from '#lib/paraglide/runtime.js';
import { type RequestHandler, redirect } from '@sveltejs/kit';

/** Back to a path on og only, never another site (`//evil.com`) or a scheme. */
const sameSitePath = (back: FormDataEntryValue | null) =>
  typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') && !back.startsWith('/\\') ? back : '/';

/**
 * The settings' Language picker posts here, and the page comes back in the new language. The cookie keeps it for
 * later pages, and the redirect names it too (`?og-locale=`, `localeChoice.fromRequest`): Safari can send the page load
 * that follows with the old cookie. Auto, or a language og doesn't have, clears it. SvelteKit's CSRF check rejects
 * cross-site form posts.
 */
export const POST: RequestHandler = async ({ request, cookies, url }) => {
  const form = await request.formData().catch(() => null);
  const locale = form?.get('locale');
  const picked = typeof locale === 'string' && isLocale(locale) ? locale : 'auto';
  const attributes = { path: '/', httpOnly: false, sameSite: 'lax', secure: url.protocol === 'https:' } as const;

  if (picked === 'auto') cookies.delete(localeChoice.COOKIE, attributes);
  else cookies.set(localeChoice.COOKIE, picked, { ...attributes, maxAge: localeChoice.MAX_AGE });

  const back = new URL(sameSitePath(form?.get('back') ?? null), url.origin);
  back.searchParams.set(localeChoice.PARAM, picked);
  redirect(303, `${back.pathname}${back.search}${back.hash}`);
};
