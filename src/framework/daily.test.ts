// Ported from tests/test_daily.py. The seeds differ from the Python version by decision
// (docs/PORTING.md); the Sudoku app test arrives with Sudoku.
import { expect, test } from 'vitest';
import { createDaily, dailyDoc, dailySeed, type DailyResults } from './daily';

const DAY = '2026-01-01';

function daily(initial: DailyResults = {}) {
  const state = { today: DAY, results: initial };
  const challenge = createDaily('x', {
    today: () => state.today,
    read: () => state.results,
    write: (results) => (state.results = results),
  });
  return { state, challenge };
}

test('the seed is stable and specific', () => {
  // Golden values: changing the derivation would change everyone's puzzles.
  expect([dailySeed('sudoku', DAY), dailySeed('sudoku', '2026-03-14')]).toEqual([
    3992523924, 801527956,
  ]);
  expect(dailySeed('sudoku', DAY)).not.toBe(dailySeed('sudoku', '2026-01-02'));
  expect(dailySeed('sudoku', DAY)).not.toBe(dailySeed('minesweeper', DAY));
});

test('the generator repeats for the same day', () => {
  const three = (rng: () => number) => [rng(), rng(), rng()];
  const { challenge } = daily();
  expect(three(challenge.rng())).toEqual(three(daily().challenge.rng()));
  expect(challenge.rng()()).not.toBe(challenge.rng('2026-01-02')());
});

test('results keep the best and count streaks', () => {
  const { state, challenge } = daily();
  expect([challenge.completed(), challenge.streak()]).toEqual([false, 0]);
  expect(challenge.record(90, 'lower')).toBe(true);
  expect(challenge.record(120, 'lower')).toBe(false);
  expect(challenge.result()).toBe(90);
  expect(challenge.record(60, 'lower')).toBe(true);
  expect(challenge.result()).toBe(60);
  state.today = '2026-01-02';
  expect(challenge.streak()).toBe(1); // today not done yet: yesterday still counts
  challenge.record(10, 'higher');
  expect(challenge.streak()).toBe(2);
  state.today = '2026-01-04';
  expect(challenge.streak()).toBe(0);
  expect(challenge.record(5, 'higher')).toBe(true);
  expect(challenge.record(4, 'higher')).toBe(false);
});

test('a puzzle finished after midnight counts for its own day', () => {
  const { state, challenge } = daily();
  state.today = '2026-01-02';
  challenge.record(30, 'lower', DAY);
  expect([challenge.result(DAY), challenge.completed()]).toEqual([30, false]);
});

test('streaks cross month and year ends', () => {
  const { state, challenge } = daily({ '2025-12-31': 1, '2026-01-01': 1 });
  expect(challenge.streak()).toBe(2);
  state.today = '2026-03-01';
  expect(daily({ '2026-02-28': 1 }).challenge.streak()).toBe(0);
});

test('old results are pruned and bad data ignored', () => {
  const { state, challenge } = daily({ '2000-01-01': 5 });
  expect(challenge.result('2000-01-01')).toBe(5);
  challenge.record(1, 'higher');
  expect(Object.keys(state.results)).toEqual([DAY]);
  expect(dailyDoc.parse({ '2026-01-01': 3, bad: 'x', '2026-01-02': 'y' }, 1)).toEqual({
    '2026-01-01': 3,
  });
  expect(dailyDoc.parse('corrupt', 1)).toBeUndefined();
});
