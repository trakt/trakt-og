/** A run of sentiment text, linked when it names a person or title on Trakt. */
export type SentimentPart = { readonly text: string; readonly href?: string };

/** What popular comments say about a title. `analysis` and `highlight` are VIP only, null for everyone else. */
export type Sentiment = {
  readonly verdict: 'positive' | 'mixed' | 'negative';
  readonly pros: readonly string[];
  readonly cons: readonly string[];
  readonly analysis: readonly SentimentPart[] | null;
  readonly highlight: readonly SentimentPart[] | null;
};
