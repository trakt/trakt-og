import { afterEach, describe, expect, it, vi } from 'vitest';
import { localeChoice } from './localeChoice.ts';

describe('util: localeChoice', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('should read a language og has from the cookies', () => {
    expect(localeChoice.read('a=1; og-locale=ja-JP; b=2')).toBe('ja-JP');
    expect(localeChoice.read('og-locale=pt-BR')).toBe('pt-BR');
  });

  it("should skip a missing cookie or a language og doesn't have", () => {
    expect(localeChoice.read(null)).toBeUndefined();
    expect(localeChoice.read('og-one-click=%7B%7D')).toBeUndefined();
    expect(localeChoice.read('og-locale=ko-KR')).toBeUndefined();
    expect(localeChoice.read('og-locale=')).toBeUndefined();
  });

  it('should post the choice with the page to come back to', () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
    history.replaceState(null, '', '/shows/trending?page=2');

    localeChoice.submit('fr-FR');

    const form = document.querySelector('form');
    expect(submit).toHaveBeenCalledOnce();
    expect([form?.method.toLowerCase(), new URL(form?.action ?? '').pathname]).toEqual(['post', '/api/locale']);
    expect(Object.fromEntries(new FormData(form ?? undefined))).toEqual({
      locale: 'fr-FR',
      back: '/shows/trending?page=2',
    });
  });
});
