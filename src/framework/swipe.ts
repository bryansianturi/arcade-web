/** Swiping on a play area presses the matching direction. */
import type { Attachment } from 'svelte/attachments';
import { touch } from './controls';

export type Swipe = 'up' | 'down' | 'left' | 'right';

export function swipeDirection(dx: number, dy: number, threshold = 24): Swipe | undefined {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return undefined;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** The element needs `touch-action: none`. One long drag can turn several times. */
export const swipe: Attachment<HTMLElement> = (area) => {
  let from: { id: number; x: number; y: number } | undefined;
  const down = (event: PointerEvent) => {
    // Buttons and options on top of the play area keep their own taps.
    if ((event.target as Element).closest('button, input, label, a')) return;
    from = { id: event.pointerId, x: event.clientX, y: event.clientY };
    area.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== from?.id) return;
    const direction = swipeDirection(event.clientX - from.x, event.clientY - from.y);
    if (!direction) return;
    from = { id: from.id, x: event.clientX, y: event.clientY };
    touch(direction, true);
    touch(direction, false);
  };
  const end = () => (from = undefined);
  area.addEventListener('pointerdown', down);
  area.addEventListener('pointermove', move);
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
  return () => {
    area.removeEventListener('pointerdown', down);
    area.removeEventListener('pointermove', move);
    area.removeEventListener('pointerup', end);
    area.removeEventListener('pointercancel', end);
  };
};
