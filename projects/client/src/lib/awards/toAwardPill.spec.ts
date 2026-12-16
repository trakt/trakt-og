import { describe, expect, it } from 'vitest';
import { duneAwardRows, pendingAwardRow, severanceAwardRows } from './awardFixtures.ts';
import { toAwardPill } from './toAwardPill.ts';
import { toAwards } from './toAwards.ts';

const pill = (rows: Parameters<typeof toAwards>[0]) => toAwardPill(toAwards(rows));

describe('toAwardPill', () => {
  it('should lead with the count of wins at the weightiest ceremony', () => {
    expect(pill(duneAwardRows)).toEqual({ count: 2, text: 'Oscars', won: true, wins: 2, nominations: 5 });
  });

  it('should name a single win', () => {
    expect(pill(duneAwardRows.slice(0, 1))).toMatchObject({ count: null, text: 'Oscar winner', won: true });
  });

  it('should fall back to nominations at the weightiest ceremony', () => {
    expect(pill(severanceAwardRows)).toEqual({
      count: 2,
      text: 'Golden Globe nominations',
      won: false,
      wins: 0,
      nominations: 4,
    });
    expect(pill(severanceAwardRows.slice(2, 3))).toMatchObject({ count: null, text: 'Golden Globe nominee' });
    expect(pill(severanceAwardRows.slice(0, 2))).toMatchObject({ count: 2, text: 'Emmy nominations' });
  });

  it('should lead with a ceremony still to name its winners', () => {
    expect(pill([...duneAwardRows, pendingAwardRow('Best Picture'), pendingAwardRow('Best Director')])).toMatchObject({
      count: 2,
      text: 'Oscar nominations',
      won: false,
    });
  });

  it('should read a festival win as a win whatever the prize', () => {
    const cannes = { slug: 'cannes', name: 'Cannes Film Festival', edition: 77, held_at: '2024-05-25' };
    const rows = ['Palme d’Or', 'Best Director'].map((name) => ({
      award: { slug: name, name },
      ceremony: cannes,
      year: 2024,
      won: true,
    }));
    expect(pill(rows)).toMatchObject({ count: null, text: 'Cannes winner', won: true });
  });

  it('should be null without awards', () => {
    expect(pill([])).toBeNull();
  });
});
