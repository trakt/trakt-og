import { describe, expect, it } from 'vitest';
import { canSeePortraits } from './canSeePortraits.ts';

describe('util: canSeePortraits', () => {
  it('should show portraits to VIPs and directors only', () => {
    expect(canSeePortraits({ isVip: true, isDirector: false })).toBe(true);
    expect(canSeePortraits({ isVip: false, isDirector: true })).toBe(true);
    expect(canSeePortraits({ isVip: false, isDirector: false })).toBe(false);
    expect(canSeePortraits(null)).toBe(false);
  });
});
