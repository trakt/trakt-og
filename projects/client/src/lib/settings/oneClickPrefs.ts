import { z } from 'zod/v4';
import type { OneClick } from './OneClick.ts';

/** Both buttons ask until a member picks otherwise. */
const DEFAULTS: OneClick = { watch: 'ask', list: 'ask' };

/** Every signed-in member on this browser, by slug. */
const cookieSchema = z.record(z.string(), z.unknown());
const memberSchema = z.object({
  watch: z.enum(['ask', 'now', 'released', 'unknown']).catch(DEFAULTS.watch),
  list: z.enum(['ask', 'watchlist']).catch(DEFAULTS.list),
});

const COOKIE = 'og-one-click';
/** Browsers cap a cookie's lifetime at 400 days. */
const MAX_AGE = 400 * 86_400;

function members(value: string | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = cookieSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function read(value: string | undefined, slug: string): OneClick {
  const parsed = memberSchema.safeParse(members(value)[slug]);
  return parsed.success ? parsed.data : DEFAULTS;
}

const isDefault = (prefs: OneClick) => prefs.watch === DEFAULTS.watch && prefs.list === DEFAULTS.list;

// A member back on the defaults drops out, so the cookie only holds members who changed something.
function write(value: string | undefined, slug: string, prefs: OneClick): string {
  const { [slug]: _, ...others } = members(value);
  return JSON.stringify(isDefault(prefs) ? others : { ...others, [slug]: prefs });
}

function browserCookie(): string | undefined {
  const entry = document.cookie.split('; ').find((pair) => pair.startsWith(`${COOKIE}=`));
  return entry ? decodeURIComponent(entry.slice(COOKIE.length + 1)) : undefined;
}

/**
 * The per-browser store for what one click on the watched and list buttons does. It stays off the account on purpose:
 * the account's `watch_popup_action` defaults to `now` for every member since 2017, so following it would turn one
 * click on for nearly everyone. It's one cookie, so the server draws the buttons' labels on the first paint, and the
 * profile menu's settings write it in the browser. The value is JSON by member,
 * `{"<slug>": {"watch": "now", "list": "watchlist"}}`.
 */
export const oneClickPrefs = {
  COOKIE,
  DEFAULTS,
  /** The member's choices from the cookie's (decoded) value, or the defaults. */
  read,
  /** The cookie's next value with the member's choices replaced, keeping everyone else's. */
  write,
  /** In the browser: save the member's choices. */
  save(slug: string, prefs: OneClick): void {
    const next = write(browserCookie(), slug, prefs);
    const secure = location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${COOKIE}=${encodeURIComponent(next)}; path=/; samesite=lax; max-age=${MAX_AGE}${secure}`;
  },
};
