const FRESH_MS = 5 * 60_000;

type PlaysAreFreshParams = {
  /** When Up Next and Recently Watched were last read, in ms. */
  readAt: number;
  now: number;
  /** A play was written here, or the overlay saw your activity move, since that read. */
  moved: boolean;
};

/** Whether what Up Next and Recently Watched show is recent enough to leave alone when the tab comes back. */
export const playsAreFresh = ({ readAt, now, moved }: PlaysAreFreshParams) => !moved && now - readAt < FRESH_MS;
