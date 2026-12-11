import { type Locale, locales } from '#lib/paraglide/runtime.js';

/** Each language in its own words, as trakt-web's picker names them, so anyone can find theirs. */
const NAMES: Record<Locale, string> = {
  en: 'English',
  'en-AU': 'English (Australia)',
  'bg-BG': 'Български',
  'ca-ES': 'Català',
  'da-DK': 'Dansk',
  'de-DE': 'Deutsch',
  'el-GR': 'Ελληνικά',
  'es-ES': 'Español (España)',
  'es-MX': 'Español (México)',
  'fr-FR': 'Français',
  'fr-CA': 'Français (Canada)',
  'hu-HU': 'Magyar',
  'id-ID': 'Bahasa Indonesia',
  'it-IT': 'Italiano',
  'ja-JP': '日本語',
  'nb-NO': 'Norsk (Bokmål)',
  'nl-NL': 'Nederlands',
  'pl-PL': 'Polski',
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
  'ro-RO': 'Română',
  'ru-RU': 'Русский',
  'sv-SE': 'Svenska',
  'tr-TR': 'Türkçe',
  'uk-UA': 'Українська',
  'zh-CN': '中文 (简体)',
};

/** The flag trakt-web's picker shows before each name. */
const FLAGS: Record<Locale, string> = {
  en: '🇺🇸',
  'en-AU': '🇦🇺',
  'bg-BG': '🇧🇬',
  'ca-ES': '🇪🇸',
  'da-DK': '🇩🇰',
  'de-DE': '🇩🇪',
  'el-GR': '🇬🇷',
  'es-ES': '🇪🇸',
  'es-MX': '🇲🇽',
  'fr-FR': '🇫🇷',
  'fr-CA': '🇨🇦',
  'hu-HU': '🇭🇺',
  'id-ID': '🇮🇩',
  'it-IT': '🇮🇹',
  'ja-JP': '🇯🇵',
  'nb-NO': '🇳🇴',
  'nl-NL': '🇳🇱',
  'pl-PL': '🇵🇱',
  'pt-BR': '🇧🇷',
  'pt-PT': '🇵🇹',
  'ro-RO': '🇷🇴',
  'ru-RU': '🇷🇺',
  'sv-SE': '🇸🇪',
  'tr-TR': '🇹🇷',
  'uk-UA': '🇺🇦',
  'zh-CN': '🇨🇳',
};

const collator = new Intl.Collator('en');

/** Every language og has, by name. */
export const LOCALE_OPTIONS: readonly { value: Locale; label: string; flag: string }[] = locales
  .map((value) => ({ value, label: NAMES[value], flag: FLAGS[value] }))
  .toSorted((a, b) => collator.compare(a.label, b.label));
