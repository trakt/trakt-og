import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flagCountries } from './flagCountries.ts';

const flagFiles = readdirSync(new URL('../../../../static/flags', import.meta.url))
  .filter((file) => file.endsWith('.svg'))
  .map((file) => file.replace(/\.svg$/, ''))
  .sort();

describe('flagCountries', () => {
  it('should list exactly the flag files og ships', () => {
    expect([...flagCountries]).toEqual(flagFiles);
  });

  it('should have a flag for Kazakhstan', () => {
    expect(flagCountries).toContain('kz');
  });
});
