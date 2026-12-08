import { api } from '../../api/api.ts';
import { apiQueue } from '../../api/apiQueue.ts';
import { createRecentReads } from '../../api/recentReads.ts';
import { type CommentsClient, commentsClient } from './commentsClient.ts';
import { viewerFetch } from '../../auth/viewerFetch.ts';

const SUMMARY_KEPT_MS = 60_000;
const SUMMARIES_KEPT = 200;

let client: CommentsClient | undefined;

/** Public comment reads never send the viewer token; authenticated writes use their own client. */
export function browserCommentsClient(): CommentsClient {
  if (!client) {
    const reads = commentsClient(api({ fetch: globalThis.fetch }));
    const queuedReads = commentsClient(
      api({ fetch: (input, init) => apiQueue.run(() => globalThis.fetch(input, init)) }),
    );
    // Public totals, so they outlast a viewer switch. A write's fresh read replaces them.
    const summaries = createRecentReads({ ttlMs: SUMMARY_KEPT_MS, max: SUMMARIES_KEPT });
    const fetch = viewerFetch();
    const writes = commentsClient(api({ fetch }), fetch);
    // The summary is publicly cached for one minute in the browser and three at the worker. A post-write
    // read needs a new cache key, or it would replace the optimistic total with the pre-write response.
    const freshReads = commentsClient(
      api({
        fetch: (input, init) => {
          const url = new URL(input instanceof Request ? input.url : input);
          url.searchParams.set('og_reaction', crypto.randomUUID());
          return globalThis.fetch(url, { ...init, cache: 'no-store' });
        },
      }),
    );
    client = {
      ...writes,
      replies: reads.replies,
      reactionSummary: (id, fresh = false) => {
        if (fresh) {
          summaries.forget();
          return freshReads.reactionSummary(id);
        }
        return summaries
          .read(`${id}`, async () => {
            const summary = await queuedReads.reactionSummary(id);
            if (!summary) throw new Error(`/comments/${id}/reactions/summary did not load`);
            return summary;
          })
          .catch(() => undefined);
      },
    };
  }

  return client;
}
