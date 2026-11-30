// Ported from tests/test_chess.py (engine).
import { expect, test } from 'vitest';
import { LEVEL_SETTINGS, PST, bestMove, chooseMove, evaluate, type SearchStats } from './engine';
import { Position, uci } from './logic';

const clock = () => performance.now() / 1000;
const best = (fen: string, depth: number) =>
  uci(bestMove(Position.fromFen(fen), depth, 10, clock)!);

test('piece-square tables', () => {
  expect(Object.values(PST).map((t) => t.length)).toEqual(Array(6).fill(64));
  expect(Object.values(PST).flat().every(Number.isInteger)).toBe(true);
  expect(evaluate(Position.fromFen())).toBe(0); // a symmetric start
});

test('takes free material and finds mate', () => {
  expect(best('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1', 2)).toBe('d1d5');
  expect(best('6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1', 2)).toBe('e1e8');
});

test('does not allow a back-rank mate', () => {
  const pos = Position.fromFen('6k1/5ppp/8/8/8/1q6/8/K3R3 b - - 0 1');
  pos.push(bestMove(pos, 3, 10, clock)!);
  for (const reply of pos.legalMoves()) {
    pos.push(reply);
    expect(pos.outcome()?.winner, uci(reply)).not.toBe('w');
    pos.pop();
  }
});

test('respects the time limit and leaves the position alone', () => {
  const pos = Position.fromFen();
  const before = pos.fen();
  const stats: SearchStats = { nodes: 0, depth: 0 };
  const started = clock();
  const move = bestMove(pos, 8, 0.3, clock, stats)!;
  expect(clock() - started).toBeLessThan(2);
  expect(pos.legalMoves().map(uci)).toContain(uci(move));
  expect(pos.fen()).toBe(before);
  expect(stats.depth).toBeGreaterThanOrEqual(1);
});

test('there is no move when the game is over', () => {
  expect(bestMove(Position.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 3, 1, clock)).toBeNull();
});

test('the levels match the Python version, and easy sometimes plays at random', () => {
  expect(LEVEL_SETTINGS).toEqual({
    easy: { depth: 1, seconds: 1, blunder: 0.3 },
    medium: { depth: 3, seconds: 2.5, blunder: 0 },
    hard: { depth: 5, seconds: 4, blunder: 0 },
  });
  const pos = Position.fromFen('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1');
  expect(uci(chooseMove(pos, 'easy', () => 0.9, clock)!)).toBe('d1d5');
  expect(uci(chooseMove(pos, 'easy', () => 0, clock)!)).toBe(uci(pos.legalMoves()[0]!));
});
