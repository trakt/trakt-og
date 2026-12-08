import { afterEach, describe, expect, it } from 'vitest';
import { rateLimitPause } from './rateLimitPause.ts';

afterEach(() => rateLimitPause.start('0', 0));

describe('rateLimitPause', () => {
  it('should hold for Retry-After, counting down in whole seconds', () => {
    rateLimitPause.start('90', 1_000);

    expect(rateLimitPause.remaining(1_000)).toBe(90);
    expect(rateLimitPause.remaining(60_500)).toBe(31);
    expect(rateLimitPause.remaining(91_000)).toBe(0);
  });

  it('should pause after three thrown requests within a few seconds', () => {
    rateLimitPause.networkFailed(100_000);
    rateLimitPause.networkFailed(101_000);
    expect(rateLimitPause.remaining(101_000)).toBe(0);

    rateLimitPause.networkFailed(102_000);

    expect(rateLimitPause.remaining(102_000)).toBe(30);
  });

  it('should not pause for failures spread apart or split by an answer', () => {
    rateLimitPause.networkFailed(100_000);
    rateLimitPause.networkFailed(101_000);
    rateLimitPause.answered();
    rateLimitPause.networkFailed(102_000);
    rateLimitPause.networkFailed(120_000);
    rateLimitPause.networkFailed(140_000);

    expect(rateLimitPause.remaining(140_000)).toBe(0);
  });

  it('should hold a minute without a usable Retry-After', () => {
    rateLimitPause.start(null, 0);

    expect(rateLimitPause.remaining(0)).toBe(60);
  });
});
