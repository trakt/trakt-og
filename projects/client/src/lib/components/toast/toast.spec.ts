import { afterEach, describe, expect, it } from 'vitest';
import { RATE_LIMITED_NOTICE } from '#lib/api/RATE_LIMITED_NOTICE.ts';
import { rateLimitPause } from '#lib/api/rateLimitPause.ts';
import { toast } from './toast.svelte.ts';

describe('store: toast', () => {
  it('should put the newest toast first', () => {
    toast.success('Added to your watchlist.');
    toast.error('Something went wrong.');

    expect(toast.list.map(({ type, message }) => [type, message])).toEqual([
      ['error', 'Something went wrong.'],
      ['success', 'Added to your watchlist.'],
    ]);
  });

  it('should keep a toast action for its button', () => {
    const run = () => {};
    toast.success('You hid Season 3 of Dexter.', { label: 'Undo', run });

    expect(toast.list[0]).toMatchObject({ message: 'You hid Season 3 of Dexter.', action: { label: 'Undo', run } });
    toast.dismiss(toast.list[0]?.id ?? -1);
  });

  it('should dismiss only the toast it is given', () => {
    const [newest, oldest] = toast.list;
    toast.dismiss(newest?.id ?? -1);

    expect(toast.list).toEqual([oldest]);
  });

  describe('while the API is rate limiting the viewer', () => {
    afterEach(() => rateLimitPause.start('0', 0));

    it('should say so on an error', () => {
      rateLimitPause.start('30');
      toast.error("Doh! We couldn't save this smart list.");

      expect(toast.list[0]?.message).toBe(`Doh! We couldn't save this smart list. ${RATE_LIMITED_NOTICE}`);
    });

    it('should not say it twice, or on a success', () => {
      rateLimitPause.start('30');
      toast.error(`Doh! ${RATE_LIMITED_NOTICE} Try again in a few minutes.`);
      toast.success('Added to your watchlist.');

      expect(toast.list.slice(0, 2).map(({ message }) => message)).toEqual([
        'Added to your watchlist.',
        `Doh! ${RATE_LIMITED_NOTICE} Try again in a few minutes.`,
      ]);
    });
  });
});
