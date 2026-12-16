import { describe, expect, it } from 'vitest';
import { duneAwardRows, severanceAwardRows } from './awardFixtures.ts';
import { toAwards } from './toAwards.ts';
import { toAwardTiles } from './toAwardTiles.ts';

describe('toAwardTiles', () => {
  it("should count a movie's wins, nominations, ceremonies and people", () => {
    expect(toAwardTiles(toAwards(duneAwardRows))).toEqual([
      { kind: 'wins', title: 'Wins', value: '2' },
      { kind: 'nominations', title: 'Nominations', value: '5' },
      { kind: 'ceremonies', title: 'Ceremonies', value: '2' },
      { kind: 'people', title: 'People', value: '11' },
    ]);
  });

  it('should leave people out when no award names anyone', () => {
    expect(toAwardTiles(toAwards(severanceAwardRows)).map(({ kind }) => kind)).toEqual([
      'wins',
      'nominations',
      'ceremonies',
    ]);
  });

  it('should be empty without awards', () => {
    expect(toAwardTiles([])).toEqual([]);
  });
});
