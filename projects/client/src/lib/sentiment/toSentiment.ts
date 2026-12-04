import type { z } from 'zod/v4';
import type { Sentiment } from './Sentiment.ts';
import type { sentimentSchema } from './sentimentSchema.ts';
import { toSentimentText } from './toSentimentText.ts';

const sentences = (themes: readonly { theme: string }[]) =>
  themes
    .map(({ theme }) => theme.trim())
    .filter(Boolean)
    .map((theme) => (theme.endsWith('.') ? theme : `${theme}.`));
const text = (value: string | null | undefined) => (value?.trim() ? toSentimentText(value.trim()) : null);

/** The API's sentiment for the summary, or null when it has nothing to show. Each pro and con reads as a sentence. */
export function toSentiment({
  sentiment,
  aspect,
  analysis,
  highlight,
}: z.infer<typeof sentimentSchema>): Sentiment | null {
  const view = {
    verdict: sentiment.overall,
    pros: sentences(aspect.pros),
    cons: sentences(aspect.cons),
    analysis: text(analysis),
    highlight: text(highlight),
  };
  const empty = view.pros.length === 0 && view.cons.length === 0 && !view.analysis && !view.highlight;
  return empty ? null : view;
}
