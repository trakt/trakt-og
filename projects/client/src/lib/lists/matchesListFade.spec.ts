import { describe, expect, it } from 'vitest';
import { quickIconFill } from '../components/media/quickIconFill.ts';
import { matchesListFade } from './matchesListFade.ts';
const now = new Date('2026-12-03T00:00:00Z');
const match = (option: string, notes?: string) =>
  matchesListFade({ option, notes, now, state: {}, fill: quickIconFill({ state: {} }) });
const releaseMatch = (option: string, release: { at: string | null; status: string | null }) =>
  matchesListFade({ option, release, now, state: {}, fill: quickIconFill({ state: {} }) });
describe('matchesListFade', () => {
  it('should fade notes without needing an overlay, treating blank notes as absent', () => {
    expect(match('notes', 'A favorite.')).toBe(true);
    expect(match('nonotes', ' ')).toBe(true);
    expect(match('nonotes', 'A favorite.')).toBe(false);
  });
  it('should not fade unknown overlay state or an item without release facts', () => {
    expect(match('unwatched')).toBe(false);
    expect(match('released')).toBe(false);
    expect(match('noreleasedate')).toBe(false);
    expect(match('airing')).toBe(false);
    const state = { watched: true, plays: 1 };
    expect(matchesListFade({ option: 'watched', now, state, fill: quickIconFill({ state }) })).toBe(true);
  });
  it('should fade a movie or show with no release date, and a show that is still airing', () => {
    expect(releaseMatch('noreleasedate', { at: null, status: 'planned' })).toBe(true);
    expect(releaseMatch('noreleasedate', { at: '2026-05-01', status: 'released' })).toBe(false);
    expect(releaseMatch('airing', { at: '2020-01-01', status: 'returning series' })).toBe(true);
    expect(releaseMatch('airing', { at: '2020-01-01', status: 'ended' })).toBe(false);
  });
});
