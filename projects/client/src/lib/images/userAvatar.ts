/**
 * A member's uploaded avatar, built from their Trakt id. A member without one is a 404, which `brokenImageFallback`
 * turns into OG's placeholder avatar. Prefer `avatarOf` where the API sent the member's own URL.
 */
export function userAvatar(id: number): string {
  return `https://media.trakt.tv/users/${id}/avatar.webp`;
}

/** A user object as the API sends it: `images` comes with `extended=full` or `extended=images`. */
export type AvatarSource = {
  readonly ids: { readonly trakt?: number | null };
  readonly images?: { readonly avatar?: { readonly full?: string | null } | null } | null;
};

/**
 * The member's avatar: the API's own URL when it sent one, which carries the Gravatar fallback and the `?v=` upload
 * stamp that shows a new upload right away, else one built from their id. Without either it is undefined.
 */
export function avatarOf({ ids, images }: AvatarSource): string | undefined {
  const full = images?.avatar?.full?.trim();
  if (full) return /^(https?:)?\/\//.test(full) ? full : `https://${full}`;
  return ids.trakt ? userAvatar(ids.trakt) : undefined;
}
