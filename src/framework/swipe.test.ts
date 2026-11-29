import { expect, test } from 'vitest';
import { swipeDirection } from './swipe';

test.each([
  [30, 5, 'right'],
  [-30, 5, 'left'],
  [4, 40, 'down'],
  [-4, -40, 'up'],
  [10, 10, undefined],
])('a drag of (%i, %i) is %s', (dx, dy, direction) => {
  expect(swipeDirection(dx, dy)).toBe(direction);
});
