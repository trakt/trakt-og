import { describe, expect, it } from 'vitest';
import { localeChoice } from './localeChoice.ts';

describe('util: localeChoice', () => {
  describe('for a request', () => {
    const request = (url: string, cookie?: string) =>
      new Request(`https://og.trakt.tv${url}`, { headers: cookie ? { cookie } : {} });

    it('should go by the language just picked over the cookie', () => {
      expect(localeChoice.fromRequest(request('/shows?og-locale=ja-JP', 'og-locale=de-DE'))).toBe('ja-JP');
      expect(localeChoice.fromRequest(request('/shows?og-locale=auto', 'og-locale=de-DE'))).toBe('auto');
    });

    it('should go by the cookie, else Auto, without a pick og has in the URL', () => {
      expect(localeChoice.fromRequest(request('/shows', 'og-locale=de-DE'))).toBe('de-DE');
      expect(localeChoice.fromRequest(request('/shows?og-locale=xx', 'og-locale=de-DE'))).toBe('de-DE');
      expect(localeChoice.fromRequest(request('/shows'))).toBe('auto');
    });
  });
});
