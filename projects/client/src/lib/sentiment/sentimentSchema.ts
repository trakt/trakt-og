import { z } from 'zod/v4';

/**
 * What popular comments say about a title, from `/v3/media/:type/:slug/info/0/version/2`. Every signed-in viewer gets
 * the verdict and the pros and cons; a VIP also gets the analysis and highlight, so those are optional. The keywords
 * and confidences aren't shown, so they aren't read.
 */
export const sentimentSchema = z.object({
  sentiment: z.object({ overall: z.enum(['positive', 'mixed', 'negative']) }),
  aspect: z.object({
    pros: z.array(z.object({ theme: z.string() })),
    cons: z.array(z.object({ theme: z.string() })),
  }),
  analysis: z.string().nullish(),
  highlight: z.string().nullish(),
});
