import { describe, expect, it } from 'vitest';
import { canSeeAwards } from './canSeeAwards.ts';

describe('util: canSeeAwards', () => {
  it('should show awards to directors only', () => {
    expect(canSeeAwards({ isDirector: true })).toBe(true);
    expect(canSeeAwards({ isDirector: false })).toBe(false);
    expect(canSeeAwards(null)).toBe(false);
  });
});
