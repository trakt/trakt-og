import { describe, expect, it } from 'vitest';
import { visitorDepth } from './visitorDepth.ts';

describe('visitorDepth', () => {
  it('should read the depth of a capped answer', () => {
    expect(visitorDepth(new Headers({ 'X-Visitor-Depth': '25' }))).toBe(25);
  });

  it('should be null for a whole list', () => {
    expect(visitorDepth(new Headers())).toBeNull();
  });

  it('should be null without headers or with a depth that is not a positive number', () => {
    expect(visitorDepth(null)).toBeNull();
    expect(visitorDepth(new Headers({ 'X-Visitor-Depth': '0' }))).toBeNull();
    expect(visitorDepth(new Headers({ 'X-Visitor-Depth': 'all' }))).toBeNull();
  });
});
