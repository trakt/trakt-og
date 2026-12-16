import { describe, expect, it } from 'vitest';
import { duneAwardRows, onlyMurdersAwardRows } from './awardFixtures.ts';
import { toAwardCeremonies } from './toAwardCeremonies.ts';
import { toAwards } from './toAwards.ts';

const ceremonies = (rows: Parameters<typeof toAwards>[0]) => toAwardCeremonies(toAwards(rows), 'mdy');

describe('toAwardCeremonies', () => {
  it('should group the awards by ceremony, weightiest first, with the night and the tally', () => {
    expect(ceremonies(duneAwardRows).map(({ name, when, won, count }) => [name, when, won, count])).toEqual([
      ['Academy Awards', 'March 2, 2025', 2, 4],
      ['Golden Globes', 'January 5, 2025', 0, 1],
    ]);
  });

  it('should split a ceremony into its years, newest first', () => {
    const [globes, emmys] = ceremonies(onlyMurdersAwardRows);
    expect(globes?.when).toBe('2022 to 2027');
    expect(globes?.years.map(({ year }) => year)).toEqual([2027, 2026, 2025, 2024, 2023, 2022]);
    expect(emmys?.name).toBe('Primetime Emmys');
  });

  it("should put a year's wins ahead of its nominations", () => {
    const [oscars] = ceremonies(duneAwardRows);
    expect(oscars?.years[0]?.awards.map(({ won }) => won)).toEqual([true, true, false, false]);
    expect(oscars?.years[0]?.won).toBe(2);
  });
});
