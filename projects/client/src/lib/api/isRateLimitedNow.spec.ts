import { afterEach, describe, expect, it } from 'vitest';
import { isRateLimitedNow } from './isRateLimitedNow.ts';
import { rateLimitPause } from './rateLimitPause.ts';

afterEach(() => rateLimitPause.start('0', 0));

describe('isRateLimitedNow', () => {
  it('should flag a rate-limited read', () => {
    expect(isRateLimitedNow({ message: 'Rate limited', rateLimited: true })).toBe(true);
  });

  it('should flag any failure while the browser holds its API requests', () => {
    rateLimitPause.start('30');

    expect(isRateLimitedNow(new TypeError('Load failed'))).toBe(true);
    expect(isRateLimitedNow()).toBe(true);
  });

  it('should not flag other failures', () => {
    expect(isRateLimitedNow(new TypeError('Load failed'))).toBe(false);
    expect(isRateLimitedNow()).toBe(false);
  });
});
