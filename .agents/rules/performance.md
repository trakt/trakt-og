# Performance

Smooth means the same page with less work. Every rule here came from a counted win; the file in parentheses shows it.

## Cards and popovers

- **A closed popover renders its shell, not its body.** Mount the body on the first `beforetoggle` to `open` and keep it mounted. The element, its title and its anchor stay, so `aria-controls` and `anchor-name` still resolve. Focus the first choice in `toggle`, which fires after Svelte has flushed the body. (`prompt/PromptPopover.svelte`, `rating/RatingPopover.svelte`, `lists/MediaList.svelte`)
- **A tooltip renders on its first hover or focus**, like Bootstrap's, and stays. A text tooltip describes its trigger with `aria-description` until then, so it needs no element to point at. On The Simpsons that was 247 hidden popovers, 74 KB raw and 780 of 3,970 elements in the server HTML, but only 3.5 KB gzip: repeated markup compresses well, so count elements, not wire bytes. (`tooltip/Tooltip.svelte`)
- **Nothing per card runs while hidden.** A loader, dialog or overlay a card might open mounts on first use, not with the card. A hidden `LoadingOverlay` keeps its two infinite animations running, and a closed `<dialog>` still fetches its images. (`lists/MediaList.svelte`, `media/ListRow.svelte`)
- **One observer serves every card.** Share a module-level `IntersectionObserver` or `ResizeObserver` and map elements to callbacks with a `WeakMap`. (`comments/onceInView.ts`, `discover/DiscoverLists.svelte`)

## Layout

- **Read layout where it is clean, write it later.** In a `ResizeObserver` callback, read sizes right away and defer only the state write to `requestAnimationFrame`. Svelte flushes state in a microtask between frame callbacks, so a read inside the frame forces a layout per instance. (`readmore/ReadMore.svelte`, `notes/NoteText.svelte`)
- **Batch reads and writes across instances**: unhide all, read all, then hide all. (`discover/DiscoverLists.svelte`)
- **Do cheap checks before DOM queries in global handlers.** A window `keydown` runs on every keystroke on the page. (`summary/ItemNav.svelte`)

## Paint

- **Animate `opacity` and `transform` only.** A `box-shadow` or size animation repaints every frame, and under a `backdrop-filter` it re-runs the blur too. Put the effect on a pseudo-element and fade it. (`first-night/FirstNightProgress.svelte`)

## Reactivity

- **`overlay.state()` is memoized per slices object.** Slices are replaced, never mutated, so caches keyed on a slice (`WeakMap`) never go stale. Never mutate a slice or a returned `OverlayState`. (`overlay/createOverlay.svelte.ts`)
- **Pass the season when you have it.** `overlay.state('episode', id, { show, number, episode })` is a direct lookup. Without it the overlay uses its episode index. A watch target without a season makes the watch click search for the episode first. (`shows/EpisodeList.svelte`)
- **Per-key state uses `SvelteMap`**, not a record replaced with a spread. A spread re-runs every reader on every key. (`comments/createCommentReactions.svelte.ts`)
- **Large read-only arrays use `$state.raw`** when they are only reassigned. (`lists/createListManager.svelte.ts`)
- **Keep overlay reads out of mappers.** Build view models in a `$derived` that doesn't read the overlay, and join the overlay state in a second one. (`calendars/CalendarPage.svelte`)
- **Cache `Intl` formatters by their options.** (`calendars/airTime.ts`, `utils/format/formatNumber.ts`)

## Navigation

- **Link to a page route, never to a redirect.** The client router only knows page routes, so a link to a `+server.ts` redirect is a full document reload plus a hop. Build the final URL (`lists/listPath.ts`, the viewer's own slug instead of `/users/me`). (`header/Header.svelte`, `discover/toListCard.ts`)
- **Links fetch their page's code as they scroll into view** (`data-sveltekit-preload-code="viewport"` on `<body>`), so a quick click, a tap or Enter doesn't wait for it. Data still waits for a tap, since it costs API calls. On a throttled connection, a fast first click from a chart to a show went from about 4s to 0.4s, for about 160 to 200 KB (gzip) more script on a link-heavy page's first load and about 70 KB over a four-page visit. SvelteKit watches only the links on the page when a navigation ends; links that appear later (streamed sections, opened popovers) load their code on hover or tap. (`app.html`)
- **The root layout's load tracks nothing that changes between pages.** A layout that reads `route`, `url` or a param reruns on every client navigation that changes it, and so does every layout under it that calls `parent()`: a profile tab change re-sent the whole profile frame. Read such values in `untrack`. (`settings/loadViewerSession.ts`)
- **Back and Forward reuse the page data this tab loaded in the last 3 minutes** instead of rerunning its server loads: 300 to 700ms on og.trakt.tv, about 50ms from memory. Any request that isn't a read empties it, so send every write with `fetch`, never `sendBeacon` or `XMLHttpRequest`. (`hooks.client.ts`, `routing/createBackCache.ts`)
- **A parent layout runs whenever a child calls `parent()`**, even when the client then discards its result. Expensive extras a layout streams should start lazily on data requests (`isDataRequest`) with `utils/lazy`. (`users/loadProfileFrame.ts`)
- **The root layout keeps the viewer's settings between clicks.** It reads `/users/settings` through `settings/keptSettingsFetch`: the data center's cache for 5 minutes, keyed by a hash of the token and the `og-settings` revision cookie. A full page load uses it too, so a change made outside og (trakt.tv, the apps) can take those 5 minutes to show. A page load and 10 client navigations went from 11 settings reads to 1. Any write that changes `/users/settings` (settings, avatar, cover) calls `settings/markSettingsChanged` before it reloads; `settings/settingsRequest` does it for settings saves. (`settings/loadViewerSession.ts`)

## Requests

- **Read public data without the viewer's token**, so it can come from the data center's cache. `handleFetch` sends every token-less API read through `cachedApiRead`, which keeps a 200 the API marks `public` for its kind's time in `apiCachePolicy` (charts and search 5 minutes, catalog data 15, reference lists a day), or the API's `max-age` when that's shorter. Members' profiles, lists and comments come from the cache only for visitors without a session, so nobody sees their own change late. Official lists are Trakt's, so a title's `/lists/official` read and an official list's items (marked with `officialListFetch`, since the path alone can't tell them from a member's list) come from the cache for signed-in viewers too: a movie's collection no longer waits on two API reads in a row. A route that isn't listed is never kept. Discover went from 28 API reads per view to none on a hit. (`api/cachedApiRead.ts`, `api/apiCachePolicy.ts`, `api/officialList.ts`)
- **Share item-independent reads** between dialog instances with a promise per path, and never keep a failed one. (`watchnow/fetchWatchNowShared.ts`)
- **Start independent reads together.** A read that doesn't depend on a write starts with it, not after it. (`favorites/MediaFavorite.svelte`)
- **A read that needs only the layout starts on `parent()`**, not after the page's own reads. A loader starts what doesn't need the layout before it awaits `parent()`, and chains what needs only the layout on `parent().then`. A read by the requested id is dropped when a non-canonical id redirects; catch it so a failed page read doesn't leave it unhandled. Item subpages' Watch Now also waited on the item's reads; starting it on the layout cut their API time by about 80ms logged out. (`subpage/loadSubpageMedia.ts`, `discover/loadDiscover.ts`)
- **Stream the slow read, not the page.** A loader returns a section that waits on a slow read as a promise, and the page holds its place with a shimmer at its loaded size; fast reads stay awaited, so the server HTML keeps them. The profile's whole watched lists took 0.6 to 1s; streaming the boxes and Most Watched that need them cut its first byte from about 1.1s to 0.2s. Catch a streamed read that a cancelled or failed load can strand, or it's an unhandled rejection. The profile has since moved those reads to the browser (`users/profile/startProfilePanels.ts`), so the Worker never pages through them. (`users/profile/loadProfile.ts`)

## Page data

- **A full load's HTML carries every load's data, so page data holds what the first view shows.** A group offered only behind a pick ships as a count and loads when picked: a show's guest stars were 474 KB of Grey's Anatomy's 1 MB page and 186 KB of The Simpsons'. (`components/summary/ActorsStrip.svelte`, `shows/fetchGuestStars.ts`)
- **Send ids and numbers, not what's built from them.** A cast member carries its slug, Trakt id and episode count; the strip builds the link, headshot URL and "62 episodes". (`components/summary/CastMember.ts`)

## Bundle

- **Watch the boot closure** (the root layout's static imports). Anything there ships on every page. `@trakt/api` reaches boot through the overlay, header search and drop note.
- **The browser build and the Worker bundle stub `@anatine/zod-openapi`** (`src/lib/zodOpenApiShim.ts`, `vite.config.ts`, `wrangler.jsonc`). Its CommonJS build pulled a second zod into every page and 169 KB into the Worker, and og never reads OpenAPI metadata. If a dependency upgrade starts reading it, remove the shim.
- **`hooks.server.ts` statically imports only what every request needs.** A new isolate evaluates it on its first request, whatever the page. `previewHead` (crawler heads) pulled in every route's head mappers and the API client, 619 modules; loading it and `liveSocket` on first use cut a cold data request's module work by about 10ms. (`hooks.server.ts`)
- **Images in hidden markup are `loading="lazy"`**, or desktop fetches the phone splash. (`mobile-splash/MobileSplash.svelte`)

## Measuring

- Count, don't guess: elements inside closed popovers, `document.getAnimations()` while idle, `getBoundingClientRect` calls per scroll, requests per click, boot bytes from `.svelte-kit/output/client/.vite/manifest.json`.
- Compare against the same pages on `main`, and screenshot `main` twice to find the noise floor before calling a change pixel identical.
