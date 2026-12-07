/** Only its owner and collaborators can open it, so a share link would reach no one else. A Link list is shareable. */
export function isPrivateList(list: { readonly pills: readonly string[]; readonly shareLink?: boolean }): boolean {
  return list.pills.includes('Private') && !list.shareLink;
}
