import { describe, expect, it } from 'vitest';
import { preferredLocale } from './preferredLocale.ts';

const locales = ['en', 'en-AU', 'de-DE', 'fr-FR', 'fr-CA', 'pt-BR', 'pt-PT'] as const;
const pick = (header: string | null) => preferredLocale({ header, locales });

describe('util: preferredLocale', () => {
  it('should pick the exact locale, whatever its case', () => {
    expect(pick('fr-CA')).toBe('fr-CA');
    expect(pick('pt-pt,pt;q=0.9')).toBe('pt-PT');
  });

  it("should fall back to the language's default region", () => {
    expect(pick('de')).toBe('de-DE');
    expect(pick('de-AT,de;q=0.9')).toBe('de-DE');
    expect(pick('fr-BE')).toBe('fr-FR');
    expect(pick('en-GB')).toBe('en');
  });

  it('should follow the weights, not the order', () => {
    expect(pick('ja;q=0.2,fr-CA;q=0.5,de;q=0.8')).toBe('de-DE');
  });

  it("should skip languages og doesn't have", () => {
    expect(pick('ko-KR,ko;q=0.9,fr;q=0.5')).toBe('fr-FR');
  });

  it('should be undefined without a language og has', () => {
    expect(pick(null)).toBeUndefined();
    expect(pick('')).toBeUndefined();
    expect(pick('*')).toBeUndefined();
    expect(pick('ko-KR,de;q=0')).toBeUndefined();
  });
});
