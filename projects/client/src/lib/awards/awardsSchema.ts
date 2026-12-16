import { z } from 'zod/v4';

/**
 * A movie's or show's awards from `/movies/:id/awards` and `/shows/:id/awards`: one row per category and person, so a
 * category won by four people is four rows. `won` is null until the ceremony names its winners. A show's rows carry no
 * person, and neither does a movie's best picture.
 */
export const awardsSchema = z.array(
  z.object({
    award: z.object({ slug: z.string(), name: z.string() }),
    ceremony: z.object({
      slug: z.string(),
      name: z.string(),
      edition: z.number().nullish(),
      held_at: z.string().nullish(),
    }),
    year: z.number(),
    won: z.boolean().nullable(),
    person: z.object({ name: z.string(), ids: z.object({ trakt: z.number(), slug: z.string() }) }).nullish(),
  }),
);

export type AwardRow = z.infer<typeof awardsSchema>[number];
