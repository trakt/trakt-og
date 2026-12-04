import caretDown from '#lib/icons/solid/caret-down.svg?raw';
import caretUp from '#lib/icons/solid/caret-up.svg?raw';
import minus from '#lib/icons/solid/minus.svg?raw';
import { capitalize } from '#lib/utils/capitalize.ts';
import type { Sentiment } from './Sentiment.ts';

const SVGS: Readonly<Record<Sentiment['verdict'], string>> = { positive: caretUp, mixed: minus, negative: caretDown };

/** The verdict as an icon in its color: an up caret for positive, a thick dash for mixed, a down caret for negative. */
export const verdictIcon = (verdict: Sentiment['verdict']) => ({
  svg: SVGS[verdict],
  color: `var(--color-sentiment-${verdict})`,
  label: capitalize(verdict),
});
