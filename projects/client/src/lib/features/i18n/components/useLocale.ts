import { browser } from '$app/env';
import { getContext, setContext } from 'svelte';
import { type Writable, writable } from 'svelte/store';
import {
  type AvailableLocale,
  defaultLocale,
  getLocale,
  getTextDirection,
  setLocale,
} from '#lib/features/i18n/index.ts';

const LOCALE_CONTEXT_KEY = Symbol('locale');

export type LocaleStore = {
  subscribe: Writable<AvailableLocale>['subscribe'];
  set: (value: string) => void;
};

function syncDocument(locale: AvailableLocale) {
  if (!browser) return;

  const root = globalThis.document.documentElement;
  root.lang = locale;
  root.dir = getTextDirection(locale);
}

function setStoreLocale(store: Writable<AvailableLocale>) {
  return (value: string) => {
    const locale = setLocale(value);
    store.set(locale);
    syncDocument(locale);
  };
}

/**
 * The active locale, shared through Svelte context.
 *
 * Server-side each request renders under its own `AsyncLocalStorage` locale, so the store starts at `getLocale()`.
 * On the client it starts from the `<html lang>` the server rendered, which aligns paraglide's locale with the SSR
 * output before any message is read.
 */
export function useLocale(): LocaleStore {
  const existing = getContext<Writable<AvailableLocale>>(LOCALE_CONTEXT_KEY);
  if (existing) {
    return { subscribe: existing.subscribe, set: setStoreLocale(existing) };
  }

  const initial =
    browser && globalThis.document?.documentElement.lang
      ? setLocale(globalThis.document.documentElement.lang)
      : (getLocale() ?? defaultLocale);
  const store = writable<AvailableLocale>(initial);
  setContext(LOCALE_CONTEXT_KEY, store);

  return { subscribe: store.subscribe, set: setStoreLocale(store) };
}
