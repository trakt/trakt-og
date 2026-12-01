import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import ActionButtons from './ActionButtons.svelte';

vi.mock('$app/state', () => ({ page: { url: new URL('https://og.trakt.tv/people/fixture'), data: {} } }));

const html = (progress: { watched: number; collected: number; total: number }) =>
  render(ActionButtons, {
    props: { progress, history: false, library: false, comment: false, list: false },
  }).body;

describe('component: ActionButtons', () => {
  describe('with person credit progress', () => {
    it('should count and fill against the credits the filters leave', () => {
      const body = html({ watched: 1, collected: 2, total: 4 });

      expect(body).toContain('1 / 4 items');
      expect(body).toContain('2 / 4 items');
      expect(body).toContain('inline-size: 25%');
      expect(body).toContain('inline-size: 50%');
    });

    it('should leave the bar off a button with nothing done', () => {
      const body = html({ watched: 0, collected: 0, total: 4 });

      expect(body).not.toContain('class="progress');
    });
  });
});
