import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DatePreferences } from '../settings/DatePreferences.ts';
import { SocialCircle } from './socialCircle.svelte.ts';

const datePreferences = { timeZone: 'UTC', weekStartDay: 1 } as unknown as DatePreferences;

const circle = (follows: boolean) => {
  const rowsFor = vi.fn(async () => []);
  const watching = vi.fn(async () => []);
  const social = new SocialCircle({
    feed: Promise.resolve({ follows, items: [] }),
    datePreferences,
    following: 3,
    rowsFor,
    watching,
  });
  return { social, rowsFor, watching };
};

describe('SocialCircle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should not read the week when it starts, only who is watching', async () => {
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    const { social, rowsFor, watching } = circle(true);

    const stop = social.start();
    await vi.waitFor(() => expect(watching).toHaveBeenCalled());
    stop();

    expect(rowsFor).not.toHaveBeenCalled();
  });

  it('should read the week once when asked, however many times', async () => {
    const { social, rowsFor } = circle(true);

    social.loadWeek();
    social.loadWeek();

    await vi.waitFor(() => expect(rowsFor).toHaveBeenCalledWith('week'));
    expect(rowsFor).toHaveBeenCalledTimes(1);
  });

  it('should not read the week for someone who follows nobody', async () => {
    const { social, rowsFor } = circle(false);

    social.loadWeek();
    await Promise.resolve();
    await Promise.resolve();

    expect(rowsFor).not.toHaveBeenCalled();
  });
});
