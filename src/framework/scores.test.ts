// Ported from the score tests in tests/test_storage.py. clear_scores arrives with the
// "Reset high scores" setting.
import { expect, test } from 'vitest';
import { recordScore, scoresDoc, type Scores } from './scores';

const record = (
  scores: Scores,
  app: string,
  score: number,
  variant = 'default',
  order: 'higher' | 'lower' = 'higher',
) => recordScore(scores, app, score, variant, order, '2026-01-02');

test('higher is better, and ties are not new bests', () => {
  const first = record({}, 'snake', 10);
  expect(first?.snake?.default).toEqual({ score: 10, date: '2026-01-02' });
  expect(record(first!, 'snake', 5)).toBeUndefined();
  expect(record(first!, 'snake', 10)).toBeUndefined();
  expect(record(first!, 'snake', 12)?.snake?.default?.score).toBe(12);
});

test('lower is better, per variant', () => {
  let scores = record({}, 'sudoku', 300, 'easy', 'lower')!;
  expect(record(scores, 'sudoku', 320, 'easy', 'lower')).toBeUndefined();
  scores = record(scores, 'sudoku', 250, 'easy', 'lower')!;
  scores = record(scores, 'sudoku', 900, 'hard', 'lower')!;
  expect([scores.sudoku?.easy?.score, scores.sudoku?.hard?.score]).toEqual([250, 900]);
});

test('malformed entries are ignored', () => {
  const parsed = scoresDoc.parse({ snake: { default: { score: 'lots' }, ok: { score: 2 } } }, 1);
  expect(Object.keys(parsed!.snake!)).toEqual(['ok']);
  expect(scoresDoc.parse([], 1)).toBeUndefined();
});
