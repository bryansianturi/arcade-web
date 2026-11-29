// Ported from tests/test_launcher.py::test_neighbor_moves_across_rows_and_sections.
import { expect, test } from 'vitest';
import { neighbor, type Box } from './focus';

const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height });
const boxes = [
  ...[0, 1].map((x) => box(x * 100, 0, 90, 40)), // a short row
  ...[0, 1, 2, 3].map((x) => box(x * 100, 100, 90, 90)), // a full row below
];

test.each([
  [0, 1, 0, 1],
  [1, 1, 0, 1], // end of row
  [1, 0, 1, 3], // straight down
  [5, 0, -1, 1], // up to the nearest card above
  [2, 0, 1, 2], // nothing below
])('from %i moving (%i, %i) reaches %i', (from, dx, dy, to) => {
  expect(neighbor(boxes, from, dx, dy)).toBe(to);
});

test('items of different heights on one line count as one row', () => {
  const toolbar = [box(0, 4, 80, 44), box(500, 0, 200, 52), box(0, 100, 200, 180)];
  expect(neighbor(toolbar, 0, 1, 0)).toBe(1);
  expect(neighbor(toolbar, 1, 0, 1)).toBe(2);
  expect(neighbor([], 0, 1, 0)).toBe(0);
});
