import type { SentimentPart } from './Sentiment.ts';

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const TRAKT_HOSTS: ReadonlySet<string> = new Set(['trakt.tv', 'www.trakt.tv', 'app.trakt.tv']);
const PAGES = /^\/(people|movies|shows)\/[^/]+$/;

/** og's own path for a Trakt person, movie or show page, or undefined for any other link. */
function toPath(url: string): string | undefined {
  try {
    const { hostname, pathname } = new URL(url);
    return TRAKT_HOSTS.has(hostname) && PAGES.test(pathname) ? pathname : undefined;
  } catch {
    return undefined;
  }
}

const POSSESSIVE = /^['’]s(?!\p{L})/u;
const possessive = (part: SentimentPart | undefined) =>
  part && !part.href ? (POSSESSIVE.exec(part.text)?.[0] ?? '') : '';

/** A link takes the "'s" right after it, so "Arnold Schwarzenegger's" underlines as one. */
function keepPossessives(parts: readonly SentimentPart[]): readonly SentimentPart[] {
  return parts
    .map((part, i) => {
      if (part.href) return { ...part, text: part.text + possessive(parts.at(i + 1)) };
      const previous = i === 0 ? undefined : parts.at(i - 1);
      return previous?.href ? { text: part.text.slice(possessive(part).length) } : part;
    })
    .filter((part) => part.text !== '');
}

/**
 * The API's markdown-linked text in runs: `[Austin Abrams](https://app.trakt.tv/people/austin-abrams)` becomes a link
 * to og's `/people/austin-abrams`, with any "'s" after it. A link anywhere else keeps only its text.
 */
export function toSentimentText(text: string): readonly SentimentPart[] {
  const matches = [...text.matchAll(LINK)];
  const ends = matches.map((match) => match.index + match[0].length);
  const parts = matches.flatMap((match, i) => {
    const start = i === 0 ? 0 : (ends.at(i - 1) ?? 0);
    const before = text.slice(start, match.index);
    const href = toPath(match[2] ?? '');
    const link = { text: match[1] ?? '', ...(href ? { href } : {}) };
    return before ? [{ text: before }, link] : [link];
  });
  const rest = text.slice(ends.at(-1) ?? 0);
  return keepPossessives(rest ? [...parts, { text: rest }] : parts);
}
