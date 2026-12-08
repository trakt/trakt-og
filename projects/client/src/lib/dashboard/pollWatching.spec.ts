import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollWatching } from './pollWatching.ts';

function fakePage(visibilityState: DocumentVisibilityState = 'visible') {
  const target = new EventTarget();
  const page = {
    visibilityState,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    show(state: DocumentVisibilityState) {
      page.visibilityState = state;
      target.dispatchEvent(new Event('visibilitychange'));
    },
  };
  return page;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('pollWatching', () => {
  it('should ask at once and every 5 minutes while the page is visible', async () => {
    const page = fakePage();
    const load = vi.fn(() => Promise.resolve(1));
    const onupdate = vi.fn();

    const stop = pollWatching({ load, onupdate, page });
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(load).toHaveBeenCalledTimes(3);
    expect(onupdate).toHaveBeenCalledWith(1, false);
    stop();
  });

  it('should stop while hidden and ask again when shown', async () => {
    const page = fakePage();
    const load = vi.fn(() => Promise.resolve(1));
    const stop = pollWatching({ load, onupdate: () => {}, page });

    page.show('hidden');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(load).toHaveBeenCalledTimes(1);

    page.show('visible');
    expect(load).toHaveBeenCalledTimes(2);

    page.show('hidden');
    page.show('visible');
    expect(load).toHaveBeenCalledTimes(2);
    stop();
  });

  it('should not ask from a hidden tab, and drop an answer that lands after it stops', async () => {
    const hidden = fakePage('hidden');
    const load = vi.fn(() => Promise.resolve(1));
    pollWatching({ load, onupdate: () => {}, page: hidden })();
    expect(load).not.toHaveBeenCalled();

    const onupdate = vi.fn();
    const stop = pollWatching({ load, onupdate, page: fakePage() });
    stop();
    await vi.advanceTimersByTimeAsync(10 * 60_000);

    expect(onupdate).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('should keep going after a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(2);
    const onupdate = vi.fn();
    const stop = pollWatching({ load, onupdate, page: fakePage() });

    await vi.advanceTimersByTimeAsync(5 * 60_000);

    expect(onupdate).toHaveBeenCalledExactlyOnceWith(2, false);
    stop();
  });

  it('should not poll faster than 5 minutes', async () => {
    const load = vi.fn(() => Promise.resolve(1));
    const stop = pollWatching({ load, onupdate: () => {}, page: fakePage(), intervalMs: 1_000 });

    await vi.advanceTimersByTimeAsync(60_000);

    expect(load).toHaveBeenCalledTimes(1);
    stop();
  });

  describe('with several tabs', () => {
    const exclusive = () => {
      const held = new Set<string>();
      return {
        request: vi.fn((name: string, _options: unknown, callback: (lock: object | null) => Promise<void>) => {
          if (held.has(name)) return callback(null);
          held.add(name);
          return callback({}).finally(() => held.delete(name));
        }),
      } as unknown as LockManager;
    };

    const bus = () => {
      const channels = new Set<EventTarget>();
      return () => {
        const target = new EventTarget();
        channels.add(target);
        return {
          addEventListener: target.addEventListener.bind(target),
          removeEventListener: target.removeEventListener.bind(target),
          postMessage: (data: unknown) =>
            channels.forEach((other) => other !== target && other.dispatchEvent(new MessageEvent('message', { data }))),
          close: () => channels.delete(target),
        };
      };
    };

    it('should let only the first tab keep asking and hand its answer to the other', async () => {
      const locks = exclusive();
      const channelFor = bus();
      const leaderLoad = vi.fn(() => Promise.resolve('fresh'));
      const followerLoad = vi.fn(() => Promise.resolve('own'));
      const followed = vi.fn();

      const stopLeader = pollWatching({
        load: leaderLoad,
        onupdate: () => {},
        key: 'k',
        page: fakePage(),
        locks,
        channel: channelFor(),
      });
      await vi.advanceTimersByTimeAsync(0);
      const stopFollower = pollWatching({
        load: followerLoad,
        onupdate: followed,
        key: 'k',
        page: fakePage(),
        locks,
        channel: channelFor(),
      });
      await vi.advanceTimersByTimeAsync(20 * 60_000);

      expect(leaderLoad).toHaveBeenCalledTimes(5);
      expect(followerLoad).toHaveBeenCalledTimes(1);
      expect(followed).toHaveBeenCalledWith('fresh', true);
      stopLeader();
      stopFollower();
    });

    it('should take over when the asking tab stops', async () => {
      const locks = exclusive();
      const channelFor = bus();
      const followerLoad = vi.fn(() => Promise.resolve('own'));

      const stopLeader = pollWatching({
        load: () => Promise.resolve('fresh'),
        onupdate: () => {},
        key: 'k',
        page: fakePage(),
        locks,
        channel: channelFor(),
      });
      await vi.advanceTimersByTimeAsync(0);
      const stopFollower = pollWatching({
        load: followerLoad,
        onupdate: () => {},
        key: 'k',
        page: fakePage(),
        locks,
        channel: channelFor(),
      });
      await vi.advanceTimersByTimeAsync(0);
      stopLeader();
      await vi.advanceTimersByTimeAsync(5 * 60_000);

      expect(followerLoad).toHaveBeenCalledTimes(2);
      stopFollower();
    });
  });
});
