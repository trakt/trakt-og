type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

type Locks = Pick<LockManager, 'request'>;
type Channel = Pick<BroadcastChannel, 'postMessage' | 'close' | 'addEventListener' | 'removeEventListener'>;

type PollWatchingParams<T> = {
  load: () => Promise<T>;
  /** `shared` is true when another tab asked and this tab was handed its answer. */
  onupdate: (value: T, shared: boolean) => void;
  /** Names the URL being asked, so only one visible tab keeps asking it and the others take that tab's answer. */
  key?: string;
  page?: Page;
  intervalMs?: number;
  locks?: Locks | undefined;
  channel?: Channel | undefined;
};

const MIN_INTERVAL_MS = 300_000;

/**
 * Calls `load` now and every 5 minutes while the page is visible, handing each answer to `onupdate`. A hidden tab
 * stops asking; showing it again asks at once unless an answer came in the last 5 minutes. With a `key`, the first
 * visible tab to take the lock keeps asking and shares each answer with the other tabs, which ask only once, when
 * they start, and take over when the asking tab hides or closes. Returns the stop function, after which a late answer
 * is dropped. A failed load keeps what was there.
 */
export function pollWatching<T>({
  load,
  onupdate,
  key,
  page = document,
  intervalMs = MIN_INTERVAL_MS,
  locks = key ? globalThis.navigator?.locks : undefined,
  channel = key && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`poll:${key}`) : undefined,
}: PollWatchingParams<T>): () => void {
  const interval = Math.max(intervalMs, MIN_INTERVAL_MS);
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = false;
  let askedAt = Number.NEGATIVE_INFINITY;
  let release: (() => void) | undefined;

  const lead = () =>
    new Promise<boolean>((resolve) => {
      if (!locks || !key || release) return resolve(true);
      void locks.request(`poll:${key}`, { ifAvailable: true }, (lock) => {
        if (!lock) return resolve(false);
        return new Promise<void>((done) => {
          release = () => {
            release = undefined;
            done();
          };
          resolve(true);
        });
      });
    });

  const ask = async (first = false) => {
    const leader = !locks || !key || (await lead());
    if (stopped || page.visibilityState !== 'visible' || (!leader && !first)) return;
    askedAt = Date.now();
    load()
      .then((value) => {
        if (stopped) return;
        onupdate(value, false);
        channel?.postMessage(value);
      })
      .catch(() => {});
  };

  const sync = () => {
    clearInterval(timer);
    timer = undefined;
    if (stopped) return;
    if (page.visibilityState !== 'visible') {
      release?.();
      return;
    }
    if (Date.now() - askedAt >= interval) void ask(true);
    timer = setInterval(() => void ask(), interval);
  };

  const receive = (event: Event) => {
    if (stopped) return;
    askedAt = Date.now();
    onupdate((event as MessageEvent<T>).data, true);
  };

  channel?.addEventListener('message', receive);
  page.addEventListener('visibilitychange', sync);
  sync();

  return () => {
    stopped = true;
    clearInterval(timer);
    release?.();
    channel?.removeEventListener('message', receive);
    channel?.close();
    page.removeEventListener('visibilitychange', sync);
  };
}
