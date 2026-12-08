import { describe, expect, it } from 'vitest';
import { sameContent } from './sameContent.ts';

describe('sameContent', () => {
  it('should match a rebuilt slice with the same nested watches', () => {
    const build = () => new Map([[1, new Map([[1, new Map([[10, ['2026-01-01']]])]])]]);

    expect(sameContent(build(), build())).toBe(true);
  });

  it('should tell a new watch date apart', () => {
    const before = new Map([[1, new Map([[1, new Map([[10, ['2026-01-01']]])]])]]);
    const after = new Map([[1, new Map([[1, new Map([[10, ['2026-01-02', '2026-01-01']]])]])]]);

    expect(sameContent(before, after)).toBe(false);
  });

  it('should compare id sets by their members', () => {
    expect(sameContent(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(sameContent(new Set([1, 2]), new Set([1, 3]))).toBe(false);
  });

  it('should tell a set from a map of reset dates', () => {
    expect(sameContent(new Set([1]), new Map([[1, '2026-01-01']]))).toBe(false);
  });
});
