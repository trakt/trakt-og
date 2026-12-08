import { isApiRateLimited } from './isApiRateLimited.ts';
import { rateLimitPause } from './rateLimitPause.ts';

/**
 * Whether a failure is the API rate limiting the viewer: `error` is a rate-limited read, or the browser is holding its
 * API requests after a 429 or a blocked preflight, whose failures surface as anything from a null body to a TypeError.
 */
export const isRateLimitedNow = (error?: unknown): boolean => isApiRateLimited(error) || rateLimitPause.remaining() > 0;
