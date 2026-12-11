import { baseLocale, defineCustomServerStrategy, type Locale, locales } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { preferredLocale } from './preferredLocale.ts';

type WithLocaleParams = {
  request: Request;
  /** A crawler or link preview, which always gets English. */
  bot: boolean;
  render: (locale: Locale) => Promise<Response>;
};

defineCustomServerStrategy('custom-acceptLanguage', {
  getLocale: (request) => preferredLocale({ header: request?.headers.get('accept-language') ?? null, locales }),
});

/**
 * Renders a request in the visitor's language (`preferredLocale`), else English. Messages read it from the request's
 * own store, so concurrent requests in one isolate never mix. Bots skip the store and render the base locale, so what
 * gets indexed and previewed is the same for everyone.
 */
export function withLocale({ request, bot, render }: WithLocaleParams): Promise<Response> {
  if (bot) return render(baseLocale);
  return paraglideMiddleware(request, ({ locale }) => render(locale));
}
