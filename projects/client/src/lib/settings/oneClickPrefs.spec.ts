import { describe, expect, it } from 'vitest';
import { oneClickPrefs } from './oneClickPrefs.ts';

describe('oneClickPrefs', () => {
  it('should ask on both buttons for a member who never changed them', () => {
    expect(oneClickPrefs.read(undefined, 'sean')).toEqual({ watch: 'ask', list: 'ask' });
    expect(oneClickPrefs.read('{"justin":{"watch":"now","list":"watchlist"}}', 'sean')).toEqual({
      watch: 'ask',
      list: 'ask',
    });
  });

  it("should read the member's choices", () => {
    expect(oneClickPrefs.read('{"sean":{"watch":"released","list":"watchlist"}}', 'sean')).toEqual({
      watch: 'released',
      list: 'watchlist',
    });
  });

  describe('for unreadable values', () => {
    it('should ask', () => {
      expect(oneClickPrefs.read('not json', 'sean')).toEqual(oneClickPrefs.DEFAULTS);
      expect(oneClickPrefs.read('[1,2]', 'sean')).toEqual(oneClickPrefs.DEFAULTS);
      expect(oneClickPrefs.read('{"sean":"now"}', 'sean')).toEqual(oneClickPrefs.DEFAULTS);
    });

    it('should ask on just the button whose choice it no longer knows', () => {
      expect(oneClickPrefs.read('{"sean":{"watch":"yesterday","list":"watchlist"}}', 'sean')).toEqual({
        watch: 'ask',
        list: 'watchlist',
      });
    });
  });

  it("should write the member's choices and keep everyone else's", () => {
    const next = oneClickPrefs.write('{"justin":{"watch":"unknown","list":"ask"}}', 'sean', {
      watch: 'now',
      list: 'ask',
    });
    expect(JSON.parse(next)).toEqual({
      justin: { watch: 'unknown', list: 'ask' },
      sean: { watch: 'now', list: 'ask' },
    });
  });

  it('should drop a member back on the defaults', () => {
    const next = oneClickPrefs.write('{"sean":{"watch":"now","list":"ask"}}', 'sean', oneClickPrefs.DEFAULTS);
    expect(JSON.parse(next)).toEqual({});
  });
});
