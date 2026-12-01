import { describe, expect, it } from 'vitest';
import { watchedSince } from './watchedSince.ts';

describe('util: watchedSince', () => {
  it('should count every watch without a rewatch', () => {
    expect(watchedSince(undefined)('2020-01-01T00:00:00.000Z')).toBe(true);
    expect(watchedSince('')('2020-01-01T00:00:00.000Z')).toBe(true);
  });

  it('should count a watch kept to the minute the rewatch started in', () => {
    const since = watchedSince('2025-12-15T04:53:29.000Z');

    expect(since('2025-12-15T04:53:00.000Z')).toBe(true);
    expect(since('2025-12-15T04:54:00Z')).toBe(true);
  });

  it('should leave out a watch from before that minute', () => {
    expect(watchedSince('2025-12-15T04:53:29.000Z')('2025-12-15T04:52:00.000Z')).toBe(false);
  });
});
