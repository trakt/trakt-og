import { describe, expect, it } from 'vitest';
import { duneAwardRows, severanceAwardRows } from './awardFixtures.ts';
import { toAwards } from './toAwards.ts';

describe('toAwards', () => {
  it('should fold the rows into one award per category, with everyone named on it', () => {
    const awards = toAwards(duneAwardRows);
    expect(awards.map(({ category }) => category)).toEqual([
      'Best Sound',
      'Best Visual Effects',
      'Best Cinematography',
      'Best Production Design',
      'Best Motion Picture - Drama',
    ]);
    expect(awards[0]?.people.map(({ name }) => name)).toEqual([
      'Doug Hemphill',
      'Gareth John',
      'Ron Bartlett',
      'Richard King',
    ]);
  });

  it('should win a category for everyone on it when any of them won', () => {
    const [sound, effects, cinematography] = toAwards(duneAwardRows);
    expect([sound?.won, effects?.won, cinematography?.won]).toEqual([true, true, false]);
  });

  it('should keep the ceremony and leave an award to the title without people', () => {
    const globe = toAwards(duneAwardRows).at(-1);
    expect(globe).toMatchObject({ ceremony: { slug: 'golden-globes', edition: 82 }, year: 2025, people: [] });
  });

  it('should put the newest year first', () => {
    expect(toAwards(severanceAwardRows).map(({ year }) => year)).toEqual([2026, 2025, 2023, 2022]);
  });

  it('should leave a category pending until its winners are named', () => {
    const [award] = toAwards([{ ...(duneAwardRows[6] as (typeof duneAwardRows)[number]), won: null }]);
    expect(award?.won).toBeNull();
  });
});
