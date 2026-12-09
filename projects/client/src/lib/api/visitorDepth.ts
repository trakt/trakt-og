import { positiveInt } from '../utils/positiveInt.ts';

/**
 * How many of a list's newest items the API let this read see, from `X-Visitor-Depth`, or null when it sent the whole
 * list. A capped read ignores sorts and filters, and its pagination counts stop at the depth.
 */
export function visitorDepth(headers: Headers | null | undefined): number | null {
  const depth = positiveInt(headers?.get('x-visitor-depth') ?? null, 0);
  return depth > 0 ? depth : null;
}
