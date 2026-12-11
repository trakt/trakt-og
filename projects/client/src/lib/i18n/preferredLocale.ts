type PreferredLocaleParams<T extends string> = {
  /** The request's `Accept-Language`. */
  header: string | null;
  /** og's locales, each language's default region first (`fr-FR` before `fr-CA`). */
  locales: readonly T[];
};

const languageOf = (tag: string) => tag.split('-').at(0) ?? tag;

/**
 * The first of the browser's languages og has, by weight: the exact locale (`fr-CA`), else that language's first
 * locale, so `de` and `de-AT` get `de-DE`. Undefined when og has none of them.
 */
export function preferredLocale<T extends string>({ header, locales }: PreferredLocaleParams<T>): T | undefined {
  if (!header) return undefined;

  const tags = header
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.split(';').map((piece) => piece.trim().toLowerCase());
      const weight = params.find((param) => param.startsWith('q='));
      return { tag, q: weight ? Number(weight.slice(2)) : 1 };
    })
    .filter(({ tag, q }) => tag && tag !== '*' && q > 0)
    .toSorted((a, b) => b.q - a.q);

  const exact = (tag: string) => locales.find((locale) => locale.toLowerCase() === tag);
  const sameLanguage = (tag: string) => locales.find((locale) => languageOf(locale.toLowerCase()) === languageOf(tag));

  return tags.map(({ tag }) => exact(tag) ?? sameLanguage(tag)).find((locale) => locale !== undefined);
}
