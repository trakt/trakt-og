import { loadListCatalog } from './loadListCatalog.ts';
import type { PickerList } from './PickerList.ts';

let kept: { viewer: string; lists: readonly PickerList[] } | undefined;
let running: { viewer: string; lists: Promise<readonly PickerList[]> } | undefined;

const unpicked = (lists: readonly PickerList[]) => lists.map((list) => ({ ...list, selected: false }));

/**
 * The viewer's lists for the list picker, kept for the tab's life so the picker opens drawn and refreshes behind. A
 * hover starts the first read; overlapping reads share one request.
 */
export const pickerCatalog = {
  /** The lists from the last read or write, for this viewer. */
  peek: (viewer: string) => (kept?.viewer === viewer ? kept.lists : undefined),
  /** A fresh read, shared with any already running. */
  load(viewer: string, fetch: typeof globalThis.fetch): Promise<readonly PickerList[]> {
    if (running?.viewer === viewer) return running.lists;
    const lists = loadListCatalog(fetch)
      .then((fresh) => {
        kept = { viewer, lists: fresh };
        return fresh;
      })
      .finally(() => {
        if (running?.lists === lists) running = undefined;
      });
    running = { viewer, lists };
    return lists;
  },
  /** The picker's lists after it changed them: new counts, a new list. */
  remember(viewer: string, lists: readonly PickerList[]) {
    kept = { viewer, lists: unpicked(lists) };
  },
};
