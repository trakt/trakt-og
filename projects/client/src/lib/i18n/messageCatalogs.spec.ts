import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('../../../i18n/', import.meta.url);
const read = (path: string): Record<string, string> => JSON.parse(readFileSync(new URL(path, DIR), 'utf8'));

const settings: { baseLocale: string; locales: string[] } = JSON.parse(
  readFileSync(new URL('project.inlang/settings.json', DIR), 'utf8'),
);
const files = readdirSync(new URL('messages/', DIR)).filter((file) => file.endsWith('.json'));
const english = read(`messages/${settings.baseLocale}.json`);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).toSorted();
const others = settings.locales.filter((locale) => locale !== settings.baseLocale);

describe('i18n: message catalogs', () => {
  it('should have a file for every locale, and a locale for every file', () => {
    expect(files.map((file) => file.replace(/\.json$/, '')).toSorted()).toEqual(settings.locales.toSorted());
  });

  it.each(others)('should give %s every key English has, in the same order', (locale) => {
    expect(Object.keys(read(`messages/${locale}.json`))).toEqual(Object.keys(english));
  });

  it.each(others)("should keep English's placeholders in %s and leave nothing empty", (locale) => {
    const messages = read(`messages/${locale}.json`);
    const keys = Object.keys(english).filter((key) => key !== '$schema');
    for (const key of keys) {
      expect(messages[key]?.trim(), `${locale} ${key}`).toBeTruthy();
      expect(placeholders(messages[key] ?? ''), `${locale} ${key}`).toEqual(placeholders(english[key] ?? ''));
    }
  });
});
