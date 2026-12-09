import type { ProfileUser } from './ProfileUser.ts';

type Frame = { readonly profile: Pick<ProfileUser, 'isLocked'>; readonly isSelf?: boolean };

type Credentials<F> = {
  readonly fetch: typeof globalThis.fetch;
  readonly token: string | null;
  /** Missing on the read that starts before the frame lands. */
  readonly frame?: F;
};

type Params<F extends Frame, T> = {
  fetch: typeof globalThis.fetch;
  token: string | null;
  /** `parent()`, or its data when the loader already waited on it. */
  frame: F | Promise<F>;
  read: (credentials: Credentials<F>) => Promise<T>;
};

/**
 * A profile tab's one read, with the viewer's token whenever they're signed in: the API caps what a read without one
 * sees of someone else's library. `result` is null on a locked profile.
 *
 * The read starts alongside the frame, so it doesn't wait on it. A locked profile cancels it, and your own reads again
 * once the frame lands, so your saved settings apply. Given the frame's data, it makes the right read only.
 */
export async function readProfileTab<F extends Frame, T>({
  fetch,
  token,
  frame,
  read,
}: Params<F, T>): Promise<{ frame: F; result: T | null }> {
  const readFor = (known: F) => (known.profile.isLocked ? null : read({ fetch, token, frame: known }));
  if (!(frame instanceof Promise)) return { frame, result: await readFor(frame) };

  const controller = new AbortController();
  const early = read({ fetch: (input, init) => fetch(input, { ...init, signal: controller.signal }), token });
  // Read or cancelled below; a failure only counts when the early read is the one used.
  early.catch(() => undefined);
  const known = await frame;
  if (!known.profile.isLocked && !known.isSelf) return { frame: known, result: await early };
  controller.abort();
  return { frame: known, result: await readFor(known) };
}
