import { describe, expect, it } from 'vitest';
import { readProfileTab } from './readProfileTab.ts';

const frameOf = (profile: { isPrivate: boolean; isLocked: boolean }) => ({ profile, isSelf: false });
const PUBLIC = frameOf({ isPrivate: false, isLocked: false });
const VISIBLE = frameOf({ isPrivate: true, isLocked: false });
const LOCKED = frameOf({ isPrivate: true, isLocked: true });
const OWN = { ...PUBLIC, isSelf: true };

type Read = { token: string | null; framed: boolean };

/** A tab that records each read's token and whether it knew the frame. */
function tab() {
  const reads: Read[] = [];
  const read = ({ token, frame }: { token: string | null; frame?: unknown }) => {
    reads.push({ token, framed: frame !== undefined });
    return Promise.resolve(token ?? 'anonymous');
  };
  return { reads, read };
}

const later = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value)));

describe('util: readProfileTab', () => {
  describe('before the frame lands', () => {
    it("should read someone else's public profile once, with the signed-in viewer's token, alongside the frame", async () => {
      const { reads, read } = tab();
      const pending = readProfileTab({ fetch, token: 'abc', frame: later(PUBLIC), read });
      expect(reads.map(({ token }) => token)).toEqual(['abc']);
      expect(await pending).toEqual({ frame: PUBLIC, result: 'abc' });
      expect(reads).toEqual([{ token: 'abc', framed: false }]);
    });

    it('should read a public profile once without a token when signed out', async () => {
      const { reads, read } = tab();
      expect(await readProfileTab({ fetch, token: null, frame: later(PUBLIC), read })).toEqual({
        frame: PUBLIC,
        result: 'anonymous',
      });
      expect(reads).toEqual([{ token: null, framed: false }]);
    });

    it('should read a private profile the viewer may see once, with the token', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: 'abc', frame: later(VISIBLE), read })).result).toBe('abc');
      expect(reads.map(({ token }) => token)).toEqual(['abc']);
    });

    it('should cancel the read of a locked profile and read nothing else', async () => {
      const signals: (AbortSignal | null | undefined)[] = [];
      const fetch = (_input: RequestInfo | URL, init?: RequestInit) => {
        signals.push(init?.signal);
        return later(new Response());
      };
      const read = async ({ fetch: send }: { fetch: typeof globalThis.fetch }) => {
        await send('https://api.trakt.tv/users/tester/history');
        throw new Error('cancelled');
      };
      expect(await readProfileTab({ fetch, token: 'abc', frame: later(LOCKED), read })).toEqual({
        frame: LOCKED,
        result: null,
      });
      expect(signals).toHaveLength(1);
      expect(signals.at(0)?.aborted).toBe(true);
    });

    it('should cancel the early read of your own profile and read again with the frame, so your settings apply', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: 'abc', frame: later(OWN), read })).result).toBe('abc');
      expect(reads).toEqual([
        { token: 'abc', framed: false },
        { token: 'abc', framed: true },
      ]);
    });

    it('should fail with the early read when a public profile uses it', async () => {
      const read = () => Promise.reject(new Error('down'));
      await expect(readProfileTab({ fetch, token: null, frame: later(PUBLIC), read })).rejects.toThrow('down');
    });
  });

  describe('with the frame already loaded', () => {
    it("should read someone else's public profile once with the signed-in viewer's token", async () => {
      const { reads, read } = tab();
      expect(await readProfileTab({ fetch, token: 'abc', frame: PUBLIC, read })).toEqual({
        frame: PUBLIC,
        result: 'abc',
      });
      expect(reads).toEqual([{ token: 'abc', framed: true }]);
    });

    it('should read a public profile without a token when signed out', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: null, frame: PUBLIC, read })).result).toBe('anonymous');
      expect(reads.map(({ token }) => token)).toEqual([null]);
    });

    it('should read a private profile the viewer may see once with the token', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: 'abc', frame: VISIBLE, read })).result).toBe('abc');
      expect(reads.map(({ token }) => token)).toEqual(['abc']);
    });

    it('should read nothing for a locked profile', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: 'abc', frame: LOCKED, read })).result).toBeNull();
      expect(reads).toEqual([]);
    });

    it('should read your own public profile with the token', async () => {
      const { reads, read } = tab();
      expect((await readProfileTab({ fetch, token: 'abc', frame: OWN, read })).result).toBe('abc');
      expect(reads.map(({ token }) => token)).toEqual(['abc']);
    });
  });
});
