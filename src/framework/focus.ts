/** Moving keyboard focus with arrow keys and gamepads. */
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled)';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const centerX = (box: Box) => box.x + box.width / 2;
const centerY = (box: Box) => box.y + box.height / 2;
/** Boxes on one line, even if their heights differ a little. */
const sameRow = (a: Box, b: Box) =>
  Math.abs(centerY(a) - centerY(b)) < Math.min(a.height, b.height) / 2;

/**
 * The box reached by moving from `boxes[from]`. Left and right stay in the row; up and
 * down go to the nearest row, picking the closest box horizontally.
 */
export function neighbor(boxes: readonly Box[], from: number, dx: number, dy: number): number {
  const here = boxes[from];
  if (!here) return 0;
  const all = boxes.map((box, index) => ({ box, index }));
  if (dx) {
    const row = all.filter((b) => sameRow(b.box, here)).sort((a, b) => a.box.x - b.box.x);
    return row[row.findIndex((b) => b.index === from) + dx]?.index ?? from;
  }
  const beyond = all
    .filter((b) => !sameRow(b.box, here) && (centerY(b.box) - centerY(here)) * dy > 0)
    .sort(
      (a, b) => Math.abs(centerY(a.box) - centerY(here)) - Math.abs(centerY(b.box) - centerY(here)),
    );
  const nearest = beyond[0];
  if (!nearest) return from;
  const off = (b: Box) => Math.abs(centerX(b) - centerX(here));
  return beyond
    .filter((b) => sameRow(b.box, nearest.box))
    .sort((a, b) => off(a.box) - off(b.box))[0]!.index;
}

function focusables(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)].filter(
    (item) => item.tabIndex >= 0 && item.checkVisibility(),
  );
}

/** Step through the controls in `root` in order. */
export function moveFocus(root: ParentNode, step: 1 | -1): void {
  const items = focusables(root, FOCUSABLE);
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
  items[next]?.focus();
}

/** Move to the control in that direction on screen. With none focused, take `start`. */
export function moveSpatial(
  root: ParentNode,
  dx: number,
  dy: number,
  { selector = FOCUSABLE, start }: { selector?: string; start?: HTMLElement | null } = {},
): void {
  const items = focusables(root, selector);
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return (start ?? items[0])?.focus();
  const boxes = items.map((item) => item.getBoundingClientRect());
  items[neighbor(boxes, at, dx, dy)]?.focus();
}

export const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

export function clickFocused(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.click();
}
