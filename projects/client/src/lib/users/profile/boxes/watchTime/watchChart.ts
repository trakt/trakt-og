import { formatRuntime } from '../../../../utils/formatRuntime.ts';
import type { WatchChart } from './WatchTimeView.ts';

type Tip = { readonly title: string; readonly plays: string; readonly time: string };

/** One span of the All Time chart, with its plays. */
type SpanPlays = { readonly label: string; readonly plays: number };

/** "104d 7h", or "1y 290d 6h" past a year: no minutes, so the figure fits. */
export function longRuntime(minutes: number) {
  const days = Math.floor(minutes / 1440);
  const hours = `${Math.floor((minutes % 1440) / 60)}h`;
  if (days >= 365) return `${Math.floor(days / 365)}y ${days % 365}d ${hours}`;
  return days > 0 ? `${days}d ${hours}` : formatRuntime(minutes);
}

export const playCount = (plays: number) => `${plays.toLocaleString('en-US')} ${plays === 1 ? 'play' : 'plays'}`;

/** Bars scaled to the busiest, which is drawn in full white, each with its two-line tooltip. */
export function chart(values: readonly number[], tip: (i: number) => Tip, label: (peak: number) => string): WatchChart {
  const top = Math.max(0, ...values);
  const peak = values.indexOf(top);
  return {
    bars: values.map((value, i) => ({
      height: top > 0 ? (value / top) * 100 : 0,
      peak: top > 0 && i === peak,
      ...tip(i),
    })),
    label: top > 0 ? label(peak) : 'Nothing watched yet.',
  };
}

/** The All Time chart. History only counts plays, so a span's time is its plays at the member's average play length. */
export const allTimeChart = (spans: readonly SpanPlays[], perPlay: number) =>
  chart(
    spans.map(({ plays }) => plays),
    (i) => ({
      title: spans[i]?.label ?? '',
      plays: playCount(spans[i]?.plays ?? 0),
      time: `~${longRuntime(Math.round((spans[i]?.plays ?? 0) * perPlay))}`,
    }),
    (peak) => `Plays since joining. Busiest: ${spans[peak]?.label}, ${playCount(spans[peak]?.plays ?? 0)}.`,
  );
