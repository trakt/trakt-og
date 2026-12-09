import { LocaleEndpoint } from './LocaleEndpoint.ts';

type ApplyLocalePreferenceProps = {
  value: string;
  setLocale: (value: string) => void;
};

/**
 * Applies a locale to the running app and persists it to the `trakt-locale` cookie, so the next SSR render serves the
 * same language. The picker and the account-setting reconciler both go through here.
 */
export async function applyLocalePreference({ value, setLocale }: ApplyLocalePreferenceProps): Promise<void> {
  setLocale(value);

  await fetch(LocaleEndpoint.Set, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale: value }),
  });
}
