/** Shows, and seasons by show id, the viewer hid from one progress tab. */
export type HiddenProgress = {
  readonly shows: ReadonlySet<number>;
  readonly seasons: ReadonlyMap<number, ReadonlySet<number>>;
  /** The hidden shows' aired episode counts, where the API sent them. */
  readonly aired: ReadonlyMap<number, number>;
};
