import { z } from 'zod/v4';
import { isApiUnavailable } from '../api/isApiUnavailable.ts';
import { rawApiFetch } from '../api/rawApiFetch.ts';
import type { recentReads } from '../api/recentReads.ts';
import { noteRowsSchema } from '../users/notes/noteRowsSchema.ts';
import type { NotableItem } from './NotableItem.ts';
import type { PrivateNote } from './PrivateNote.ts';

type FetchPrivateNoteParams = {
  fetch: typeof fetch;
  /** Null in the browser, where `fetch` carries the viewer's sign-in. */
  token: string | null;
  item: Pick<NotableItem, 'type' | 'id' | 'slug'>;
  /** The browser's kept reads, so each type's v2 listing is read once, and where v3 is known to be unavailable. */
  kept?: { memory: Pick<typeof recentReads, 'read'>; v3: { unavailable: boolean } };
};

type Kept = NonNullable<FetchPrivateNoteParams['kept']>;

// v3 has no `@trakt/api` contract. Its rows include the favorites-list note (`type: 'favorites'`), which isn't this one.
const v3NotesSchema = z.array(
  z.object({
    id: z.number(),
    notes: z.string().nullish(),
    created_at: z.string().nullish(),
    updated_at: z.string().nullish(),
    type: z.string(),
  }),
);

const json = (response: Response): Promise<unknown> =>
  response.ok ? response.json().catch(() => null) : Promise.resolve(null);

/** Every note of a type, read once for all its items when `kept`. A failed read isn't kept. */
async function listedNotes(fetch: typeof globalThis.fetch, token: string | null, plural: string, kept?: Kept) {
  const read = async () => {
    const response = await rawApiFetch({ fetch, token, path: `/users/me/notes/${plural}?limit=all` });
    const rows = noteRowsSchema.safeParse(await json(response)).data;
    if (!rows) throw new Error(`/users/me/notes/${plural} did not load`);
    return rows;
  };
  return (kept ? kept.memory.read(`notes:${plural}`, read) : read()).catch(() => undefined);
}

async function personNote(fetch: typeof globalThis.fetch, token: string | null, id: number, kept?: Kept) {
  // v3 only serves movies and shows. For people, API's listing returns every person note in one call.
  const rows = await listedNotes(fetch, token, 'people', kept);
  const note = rows?.find((row) => row.person?.ids.trakt === id)?.note;
  return note
    ? { id: note.id, text: note.notes ?? '', createdAt: note.created_at ?? null, updatedAt: note.updated_at }
    : null;
}

/** v2 lists every note of a type, so this finds the one on the item itself, not on a play, rating or favorite. */
async function listedMediaNote(
  fetch: typeof globalThis.fetch,
  token: string | null,
  { type, id }: FetchPrivateNoteParams['item'],
  kept?: Kept,
) {
  const rows = await listedNotes(fetch, token, `${type}s`, kept);
  const note = rows?.find((row) => row.attached_to.type === type && row[type]?.ids.trakt === id)?.note;
  return note
    ? { id: note.id, text: note.notes ?? '', createdAt: note.created_at ?? null, updatedAt: note.updated_at }
    : null;
}

async function mediaNote(
  fetch: typeof globalThis.fetch,
  token: string | null,
  item: FetchPrivateNoteParams['item'],
  kept?: Kept,
) {
  // v3 only serves movies and shows, by slug.
  if (!item.slug || kept?.v3.unavailable) return listedMediaNote(fetch, token, item, kept);
  const response = await rawApiFetch({
    fetch,
    token,
    path: `/v3/users/me/notes/${item.type}/${encodeURIComponent(item.slug)}`,
  });
  // v3 is Official-only. Other client IDs read v2's listing instead.
  if (isApiUnavailable(response)) {
    if (kept) kept.v3.unavailable = true;
    return listedMediaNote(fetch, token, item, kept);
  }
  const note = v3NotesSchema.safeParse(await json(response)).data?.find((row) => row.type === 'note');
  return note
    ? {
        id: note.id,
        text: note.notes ?? '',
        createdAt: note.created_at ?? null,
        updatedAt: note.updated_at ?? null,
      }
    : null;
}

/**
 * The note on a summary page's item, or null when there's none or the read fails (a stale token gets a 401 and the
 * page renders without it). Saving upserts, so a missed read can't duplicate.
 */
export function fetchPrivateNote({ fetch, token, item, kept }: FetchPrivateNoteParams): Promise<PrivateNote | null> {
  const read = item.type === 'person' ? personNote(fetch, token, item.id, kept) : mediaNote(fetch, token, item, kept);
  return read.catch(() => null);
}
