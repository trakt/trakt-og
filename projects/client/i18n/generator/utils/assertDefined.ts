/** Narrows a value the compiler may see as nullable when the caller knows it is present. */
export function assertDefined<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) {
    throw new Error('Expected a defined value');
  }
  return value;
}
