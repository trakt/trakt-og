<script lang="ts">
import {
	type AvailableLocale,
	availableLocales,
	getLocale,
} from '#lib/features/i18n/index.ts';
import { applyLocalePreference } from '#lib/features/i18n/applyLocalePreference.ts';
import * as m from '#lib/paraglide/messages.js';
import { useLocale } from './useLocale.ts';

const locale = useLocale();

const localeToFlag: Record<AvailableLocale, string> = {
	en: '🇺🇸',
	'ar-SA': '🇸🇦',
	'en-AU': '🇦🇺',
	'fr-FR': '🇫🇷',
	'fr-CA': '🇨🇦',
	'ja-JP': '🇯🇵',
	'pt-BR': '🇧🇷',
	'es-ES': '🇪🇸',
	'es-MX': '🇲🇽',
	'de-DE': '🇩🇪',
	'ro-RO': '🇷🇴',
	'nl-NL': '🇳🇱',
	'uk-UA': '🇺🇦',
	'ru-RU': '🇷🇺',
	'pl-PL': '🇵🇱',
	'it-IT': '🇮🇹',
	'bg-BG': '🇧🇬',
	'sv-SE': '🇸🇪',
	'nb-NO': '🇳🇴',
	'da-DK': '🇩🇰',
	'zh-CN': '🇨🇳',
	'tr-TR': '🇹🇷',
	'hu-HU': '🇭🇺',
	'el-GR': '🇬🇷',
	'fa-IR': '🇮🇷',
	'pt-PT': '🇵🇹',
	'ca-ES': '🇪🇸',
	'id-ID': '🇮🇩',
};

const localeToTitle: Record<AvailableLocale, string> = {
	en: 'English',
	'ar-SA': 'العربية',
	'en-AU': 'English (Australia)',
	'fr-FR': 'Français',
	'fr-CA': 'Français (Canada)',
	'ja-JP': '日本語',
	'pt-BR': 'Português (Brasil)',
	'es-ES': 'Español (España)',
	'es-MX': 'Español (México)',
	'de-DE': 'Deutsch',
	'ro-RO': 'Română',
	'nl-NL': 'Nederlands',
	'uk-UA': 'Українська',
	'ru-RU': 'Русский',
	'pl-PL': 'Polski',
	'it-IT': 'Italiano',
	'bg-BG': 'Български',
	'sv-SE': 'Svenska',
	'nb-NO': 'Norsk (Bokmål)',
	'da-DK': 'Dansk',
	'zh-CN': '中文 (简体)',
	'tr-TR': 'Türkçe',
	'hu-HU': 'Magyar',
	'el-GR': 'Ελληνικά',
	'fa-IR': 'فارسی',
	'pt-PT': 'Português (Portugal)',
	'ca-ES': 'Català',
	'id-ID': 'Bahasa Indonesia',
};

const options = $derived.by(() => {
	const current = getLocale();
	const displayNames = new Intl.DisplayNames([current], { type: 'language' });
	const collator = new Intl.Collator(current, { sensitivity: 'base' });

	return availableLocales
		.map((value) => ({
			value,
			label: `${localeToFlag[value]} ${localeToTitle[value]}`,
			sortKey: displayNames.of(value) ?? value,
		}))
		.sort((a, b) => collator.compare(a.sortKey, b.sortKey));
});

async function submit(event: Event & { currentTarget: HTMLSelectElement }) {
	await applyLocalePreference({
		value: event.currentTarget.value,
		setLocale: locale.set,
	});
}
</script>

<label class="locale">
	<span class="visually-hidden">{m.text_language()}</span>
	<select value={$locale} onchange={submit} data-testid="locale-picker">
		{#each options as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
</label>

<style>
	.locale {
		display: inline-flex;
		align-items: center;
	}

	select {
		appearance: none;
		block-size: var(--header-pill-height);
		max-inline-size: 9rem;
		padding-inline: var(--space-xs-inline);
		border: 0;
		border-radius: var(--radius-header-pill);
		background: transparent;
		color: inherit;
		font: inherit;
		text-overflow: ellipsis;
		cursor: pointer;
		transition: background-color 0.2s;
	}

	select:is(:hover, :focus-visible) {
		background-color: var(--color-header-chip-bg);
	}
</style>
