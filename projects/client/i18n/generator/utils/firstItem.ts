/** Returns the first item, throwing when the list is empty where the caller needs one. */
export function firstItem<T>(items: readonly T[]): T {
  const [first] = items;
  if (first === undefined) throw new Error('Expected at least one item');
  return first;
}
