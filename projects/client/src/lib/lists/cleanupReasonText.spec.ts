import { describe, expect, it } from 'vitest';
import { cleanupReasonText } from './cleanupReasonText.ts';

describe('util: cleanupReasonText', () => {
  it('should say how a show ended and after how many seasons', () => {
    expect(cleanupReasonText({ type: 'ended', status: 'canceled', seasons: 1 })).toBe('Canceled after 1 season');
    expect(cleanupReasonText({ type: 'ended', status: 'ended', seasons: 6 })).toBe('Ended after 6 seasons');
  });

  it('should show the Trakt rating as a whole percentage', () => {
    expect(cleanupReasonText({ type: 'rating', rating: 5.449 })).toBe('Rated 54% on Trakt');
  });

  it('should count the years on the list', () => {
    expect(cleanupReasonText({ type: 'age', years: 1 })).toBe('On your list 1 year');
    expect(cleanupReasonText({ type: 'age', years: 6 })).toBe('On your list 6 years');
  });

  it('should count whole days of runtime', () => {
    expect(cleanupReasonText({ type: 'runtime', minutes: 1500 })).toBe('1 day of runtime');
    expect(cleanupReasonText({ type: 'runtime', minutes: 5000 })).toBe('3 days of runtime');
  });

  it('should name the taste reason', () => {
    expect(cleanupReasonText({ type: 'taste' })).toBe('Not your usual taste');
  });
});
