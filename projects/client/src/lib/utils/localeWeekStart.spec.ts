import { describe, expect, it } from 'vitest';
import { localeWeekStart } from './localeWeekStart.ts';

describe('util: localeWeekStart', () => {
  it('should start the week on the first language’s first day', () => {
    expect(localeWeekStart('en-US,en;q=0.9')).toBe(0);
    expect(localeWeekStart('en-GB,en;q=0.9')).toBe(1);
    expect(localeWeekStart('de-DE')).toBe(1);
    expect(localeWeekStart('ar-EG;q=0.9')).toBe(6);
    expect(localeWeekStart('pt_BR')).toBe(0);
  });

  it('should fall back to Sunday without a usable language', () => {
    expect(localeWeekStart(null)).toBe(0);
    expect(localeWeekStart('')).toBe(0);
    expect(localeWeekStart('*')).toBe(0);
    expect(localeWeekStart('not a tag!')).toBe(0);
  });
});
