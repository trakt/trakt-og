import { api } from '../../api/api.ts';

export type CoverType = 'movie' | 'show' | 'episode';

/** An episode's show title, then its number ("2x01") and title, for the cover dialog's two-line heading. */
export interface CoverEpisode {
  readonly show: string;
  readonly number: string;
  readonly title?: string;
}

interface CoverItem {
  readonly type: CoverType;
  readonly id: number;
}

const COVER_PATH = /\/(movies|shows|episodes)\/(\d+)\/[a-z]+\/(?:fanart|screenshot)\.webp/;
const TYPES: Readonly<Record<string, CoverType>> = { movies: 'movie', shows: 'show', episodes: 'episode' };
const failed = 'Doh! We ran into some sort of error. Please try again.';

/**
 * The settings only give the cover's image URL, so its type and id come from its path: `{type}/{id}/…`.
 */
export function coverOf(url: string | null | undefined): CoverItem | undefined {
  const [, folder = '', id = ''] = url?.match(COVER_PATH) ?? [];
  const type = TYPES[folder];
  return type ? { type, id: Number(id) } : undefined;
}

export function isCoverOf(url: string | null | undefined, { type, id }: CoverItem): boolean {
  const cover = coverOf(url);
  return cover?.type === type && cover.id === id;
}

/** Makes an item's art the viewer's profile cover. */
export async function setCoverImage({ fetch, type, id }: CoverItem & { fetch: typeof globalThis.fetch }) {
  try {
    const { status } = await api({ fetch }).users.cover({ body: { cover_type: type, cover_id: id } });
    if (status === 204) return { ok: true, message: 'Cover image set! It now shows on your profile.' };
    return { ok: false, message: status === 403 ? 'This action requires VIP membership.' : failed };
  } catch {
    return { ok: false, message: failed };
  }
}
