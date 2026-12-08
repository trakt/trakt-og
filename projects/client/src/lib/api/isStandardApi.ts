import { PUBLIC_TRAKT_API } from '$app/env/public';

/**
 * Whether og runs as a Standard app (`PUBLIC_TRAKT_API=standard`), which may never call Official-only routes.
 * Features built on them hide up front instead of failing.
 */
export const isStandardApi = () => PUBLIC_TRAKT_API === 'standard';
