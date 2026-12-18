import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Tooltip from './Tooltip.svelte';

/** The page's width without its scrollbar. */
const PAGE = 1423;
/** Where the browser centers the tooltip over its trigger at the page's right edge, under the scrollbar. */
const CENTERED = { left: 1200, right: 1440 };
const TRIGGER = { left: 1338, right: 1423 };

const rect = ({ left, right }: { left: number; right: number }) =>
  DOMRect.fromRect({ x: left, y: 100, width: right - left, height: 50 });

const shift = (tooltip: Element | null) =>
  tooltip instanceof HTMLElement ? Number.parseFloat(tooltip.style.getPropertyValue('translate') || '0') : 0;

// happy-dom has no popovers, and no layout: a tooltip's box is where it's centered, moved by its own `translate`.
const open = new WeakSet<HTMLElement>();
const { matches, getBoundingClientRect } = HTMLElement.prototype;

beforeEach(() => {
  HTMLElement.prototype.showPopover = function (this: HTMLElement) {
    open.add(this);
  };
  HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
    if (!open.delete(this)) return;
    this.dispatchEvent(new Event('toggle'));
  };
  HTMLElement.prototype.matches = function (this: HTMLElement, selector: string) {
    return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
  } as typeof matches;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.matches('button')) return rect(TRIGGER);
    if (this.matches('.tooltip')) return rect(CENTERED);
    if (this.parentElement?.matches('.tooltip')) {
      const by = shift(this.parentElement);
      return rect({ left: CENTERED.left + by, right: CENTERED.right + by });
    }
    return getBoundingClientRect.call(this);
  };
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: PAGE });
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: 900 });
});

const mounted: Record<string, unknown>[] = [];

afterEach(() => {
  mounted.splice(0).forEach((component) => unmount(component));
  document.body.innerHTML = '';
  HTMLElement.prototype.matches = matches;
  HTMLElement.prototype.getBoundingClientRect = getBoundingClientRect;
});

const trigger = createRawSnippet((props: () => Record<symbol, Attachment<HTMLElement>>) => ({
  render: () => '<button type="button">December</button>',
  setup: (node) => {
    const element = node as HTMLElement;
    const detach = Object.getOwnPropertySymbols(props()).map((key) => props()[key]?.(element));
    return () => detach.forEach((cleanup) => typeof cleanup === 'function' && cleanup());
  },
}));

const button = () => document.querySelector('button') as HTMLButtonElement;
const tip = () => document.querySelector<HTMLElement>('.tooltip');

const hover = () => {
  button().dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  flushSync();
};

describe('component: Tooltip', () => {
  beforeEach(() => {
    mounted.push(mount(Tooltip, { target: document.body, props: { trigger, text: 'December recap' } }));
    flushSync();
  });

  it('should slide a tooltip under the scrollbar back onto the page', () => {
    hover();

    expect(shift(tip())).toBe(PAGE - CENTERED.right);
  });

  it('should slide it back onto the page every time, after the browser closed it for another tooltip', () => {
    hover();
    tip()?.hidePopover();
    flushSync();

    hover();

    expect(shift(tip())).toBe(PAGE - CENTERED.right);
  });
});
