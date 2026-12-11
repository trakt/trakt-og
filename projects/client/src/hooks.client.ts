import type { ClientInit } from '@sveltejs/kit/hooks';
import { navigating } from '$app/state';
import { defineCustomClientStrategy } from './lib/paraglide/runtime.js';
import { createBackCache } from './lib/routing/createBackCache.ts';

const pageKey = (url: URL) => `${url.pathname.replace(/\/$/, '')}?${url.searchParams}`;

/**
 * Back and Forward show the page from memory when this tab loaded it in the last few minutes (`createBackCache`).
 * It wraps `window.fetch` before any of og's modules load, so every write, wherever it's sent from, empties it.
 * Leaving the tab empties it too: a write in another tab or app can't come back stale.
 * Messages render in the language the server picked, which it wrote to `<html lang>`.
 */
export const init: ClientInit = () => {
  defineCustomClientStrategy('custom-document', {
    getLocale: () => document.documentElement.lang,
    setLocale: () => {},
  });
  const cache = createBackCache({
    fetch: window.fetch.bind(window),
    origin: location.origin,
    isBack: (page) => navigating.type === 'popstate' && !!navigating.to && pageKey(navigating.to.url) === pageKey(page),
  });
  window.fetch = cache.fetch;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cache.clear();
  });
};
