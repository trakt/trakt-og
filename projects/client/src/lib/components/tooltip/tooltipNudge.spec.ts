import { describe, expect, it } from 'vitest';
import { tooltipNudge } from './tooltipNudge.ts';

const viewport = { width: 1423 };

describe('tooltipNudge', () => {
  it('should leave a tooltip that fits where it is', () => {
    expect(tooltipNudge({ box: { left: 600, right: 840 }, viewport, anchor: { left: 670, right: 770 } })).toEqual({
      shift: 0,
    });
  });

  it('should slide a tooltip under the scrollbar back onto the page, its arrow still on the trigger', () => {
    expect(tooltipNudge({ box: { left: 1200, right: 1440 }, viewport, anchor: { left: 1338, right: 1423 } })).toEqual({
      shift: -17,
      arrow: 197.5,
    });
  });

  it('should slide a tooltip off the left edge back onto the page', () => {
    expect(tooltipNudge({ box: { left: -40, right: 200 }, viewport, anchor: { left: 0, right: 160 } })).toEqual({
      shift: 40,
      arrow: 80,
    });
  });

  it('should point the arrow at the trigger of a tooltip the browser already slid', () => {
    expect(tooltipNudge({ box: { left: 1183, right: 1423 }, viewport, anchor: { left: 1338, right: 1423 } })).toEqual({
      shift: 0,
      arrow: 197.5,
    });
  });

  it('should keep the start of a tooltip wider than the page on screen', () => {
    expect(tooltipNudge({ box: { left: -100, right: 1500 }, viewport: { width: 1400 } })).toEqual({
      shift: 100,
      arrow: 700,
    });
  });

  it('should keep the arrow over the same spot when it lines up with another anchor', () => {
    expect(tooltipNudge({ box: { left: 1200, right: 1440 }, viewport })).toEqual({ shift: -17, arrow: 137 });
  });
});
