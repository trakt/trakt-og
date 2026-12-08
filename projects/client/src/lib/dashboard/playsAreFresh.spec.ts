import { describe, expect, it } from 'vitest';
import { playsAreFresh } from './playsAreFresh.ts';

const readAt = 1_000_000;

describe('playsAreFresh', () => {
  it('should be fresh within 5 minutes of the last read', () => {
    expect(playsAreFresh({ readAt, now: readAt + 4 * 60_000, moved: false })).toBe(true);
  });

  it('should be stale from 5 minutes on', () => {
    expect(playsAreFresh({ readAt, now: readAt + 5 * 60_000, moved: false })).toBe(false);
  });

  it('should be stale when a play was written, however recent the read', () => {
    expect(playsAreFresh({ readAt, now: readAt + 1_000, moved: true })).toBe(false);
  });
});
