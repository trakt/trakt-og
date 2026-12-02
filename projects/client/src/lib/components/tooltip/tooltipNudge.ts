/** Sub-pixel rounding between the arrow and the box's middle, which isn't worth moving it for. */
const SLACK = 1;

type Span = Readonly<{ left: number; right: number }>;

type TooltipNudgeParams = {
  /** The open tooltip's box, centered over or under what it lines up with. */
  box: Span;
  /** The page's width without its scrollbar. */
  viewport: Readonly<{ width: number }>;
  /**
   * The trigger's box. The browser may already have slid the tooltip along to keep it on the screen, so the arrow
   * points back at the trigger's middle. Without one, the arrow stays over the spot it was on.
   */
  anchor?: Span;
};

export type TooltipNudge = {
  /** How far to slide the tooltip along its edge: its start wins when it can't fit at all. */
  shift: number;
  /** Where its arrow sits from the box's start edge, when that isn't the middle. */
  arrow?: number;
};

/** Slides a tooltip over or under its trigger back inside the page, its arrow still pointing where it did. */
export function tooltipNudge({ box, viewport, anchor }: TooltipNudgeParams): TooltipNudge {
  const width = box.right - box.left;
  const slid = Math.min(0, viewport.width - box.right);
  const shift = box.left + slid < 0 ? -box.left : slid;
  const arrow = anchor ? (anchor.left + anchor.right) / 2 - (box.left + shift) : width / 2 - shift;
  return Math.abs(arrow - width / 2) > SLACK ? { shift, arrow } : { shift };
}
