// FIXME(zod-4): see noteRowsSchema.ts. og uses the zod @trakt/api depends on, through its `zod/v4` API.
import { z } from 'zod/v4';
import { readableRows } from '../api/readableRows.ts';

const stats = {
  rating: z.number().nullish(),
  votes: z.number().nullish(),
};

const movie = z.object({
  title: z.string(),
  year: z.number().nullish(),
  ids: z.object({ trakt: z.number(), slug: z.string() }),
  runtime: z.number().nullish(),
  released: z.string().nullish(),
  status: z.string().nullish(),
  ...stats,
});

const show = z.object({
  title: z.string(),
  year: z.number().nullish(),
  ids: z.object({ trakt: z.number(), slug: z.string() }),
  first_aired: z.string().nullish(),
  last_aired: z.string().nullish(),
  status: z.string().nullish(),
  /** Per episode: an episode without its own runtime takes it. */
  runtime: z.number().nullish(),
  total_runtime: z.number().nullish(),
  aired_episodes: z.number().nullish(),
  genres: z.array(z.string()).nullish(),
  ...stats,
});

const season = z.object({
  title: z.string().nullish(),
  number: z.number(),
  ids: z.object({ trakt: z.number() }),
  first_aired: z.string().nullish(),
  total_runtime: z.number().nullish(),
  aired_episodes: z.number().nullish(),
  ...stats,
});

const episode = z.object({
  title: z.string().nullish(),
  season: z.number(),
  number: z.number(),
  number_abs: z.number().nullish(),
  episode_type: z.string().nullish(),
  ids: z.object({ trakt: z.number() }),
  runtime: z.number().nullish(),
  first_aired: z.string().nullish(),
  ...stats,
});

const person = z.object({
  name: z.string(),
  ids: z.object({ trakt: z.number(), slug: z.string() }),
});

const cleanupReason = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ended'), status: z.enum(['ended', 'canceled']), seasons: z.number() }),
  z.object({ type: z.literal('rating'), rating: z.number() }),
  z.object({ type: z.literal('taste') }),
  z.object({ type: z.literal('age'), years: z.number() }),
  z.object({ type: z.literal('runtime'), minutes: z.number() }),
]);

export type CleanupReason = z.infer<typeof cleanupReason>;

const listed = {
  rank: z.number(),
  id: z.number(),
  listed_at: z.string(),
  notes: z.string().nullish(),
  /** Why the watchlist's Clean Up sort flags it. A reason og doesn't know is dropped, not the row. */
  cleanup_reasons: z.array(cleanupReason.nullable().catch(null)).nullish().catch(null),
};

const row = z.discriminatedUnion('type', [
  z.object({ type: z.literal('movie'), movie, ...listed }),
  z.object({ type: z.literal('show'), show, ...listed }),
  z.object({ type: z.literal('season'), show, season, ...listed }),
  z.object({ type: z.literal('episode'), show, episode, ...listed }),
  z.object({ type: z.literal('person'), person, ...listed }),
]);

export type ListItemRow = z.infer<typeof row>;

/**
 * Items on a list (`/users/:id/lists/:list/items/:type/:sort_by/:sort_how?extended=full`). `@trakt/api` types
 * them without people and without `notes`, so they're parsed here. A row whose item is gone or malformed is skipped,
 * like OG's `next if item.listable.blank?`, instead of failing the page.
 */
export const listItemRowsSchema = readableRows(row);
