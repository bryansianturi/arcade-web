import { expect, test } from 'vitest';
import { createRng, randomInt } from './rng';

test('the same seed gives the same numbers in [0, 1)', () => {
  const a = createRng(7);
  const b = createRng(7);
  const values = Array.from({ length: 1000 }, a);
  expect(Array.from({ length: 1000 }, b)).toEqual(values);
  expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  expect(createRng(8)()).not.toBe(values[0]);
});

test('randomInt covers 0 to n - 1', () => {
  const rng = createRng(1);
  const seen = new Set(Array.from({ length: 200 }, () => randomInt(rng, 5)));
  expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
});

// Stored replays and daily puzzles depend on these exact numbers.
test('the generator never changes', () => {
  const rng = createRng(12345);
  expect([rng(), rng(), rng()]).toEqual([
    0.9797282677609473, 0.3067522644996643, 0.484205421525985,
  ]);
});
