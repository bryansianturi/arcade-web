// Ported from tests/test_chess.py (rules). The perft counts are the Python tests' own,
// from the Chess Programming Wiki.
import { describe, expect, test } from 'vitest';
import { Position, START_FEN, moveFromUci, square, uci } from './logic';

function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  let total = 0;
  for (const move of pos.legalMoves()) {
    pos.push(move);
    total += perft(pos, depth - 1);
    pos.pop();
  }
  return total;
}

const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

test.each([
  ['start-1', START_FEN, 1, 20],
  ['start-2', START_FEN, 2, 400],
  ['start-3', START_FEN, 3, 8902],
  ['kiwipete-1', KIWIPETE, 1, 48],
  ['kiwipete-2', KIWIPETE, 2, 2039],
  ['pos3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 3, 2812],
  ['pos4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 2, 264],
  ['pos5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 2, 1486],
])('perft %s', (_name, fen, depth, nodes) => {
  const pos = Position.fromFen(fen);
  const before = pos.fen();
  expect(perft(pos, depth)).toBe(nodes);
  expect(pos.fen()).toBe(before); // push and pop restored everything
});

function play(pos: Position, ...moves: string[]): Position {
  for (const text of moves) {
    expect(pos.legalMoves().map(uci), text).toContain(text);
    pos.push(moveFromUci(text));
  }
  return pos;
}

test('FEN round trip', () => {
  expect(Position.fromFen(KIWIPETE).fen()).toBe(KIWIPETE);
});

test('castling moves the rook and clears the rights', () => {
  const pos = Position.fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  pos.push(moveFromUci('e1g1'));
  expect([pos.board[square('f1')], pos.board[square('h1')], pos.castling]).toEqual([
    'R',
    '.',
    'kq',
  ]);
  pos.push(moveFromUci('e8c8'));
  expect([pos.board[square('d8')], pos.castling]).toEqual(['r', '']);
  pos.pop();
  pos.pop();
  expect(pos.fen()).toBe('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
});

test('no castling through check', () => {
  const moves = Position.fromFen('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1').legalMoves().map(uci);
  expect(moves).not.toContain('e1g1'); // f1 is attacked
  expect(moves).toContain('e1c1');
});

test('en passant', () => {
  const pos = play(Position.fromFen(), 'e2e4', 'a7a6', 'e4e5', 'd7d5');
  expect(pos.ep).toBe(square('d6'));
  pos.push(moveFromUci('e5d6'));
  expect([pos.board[square('d5')], pos.board[square('d6')]]).toEqual(['.', 'P']);
  pos.pop();
  expect(pos.board[square('d5')]).toBe('p');
});

test('promotion choices', () => {
  const pos = Position.fromFen('8/P7/8/8/8/8/8/k6K w - - 0 1');
  const choices = pos.legalFrom(square('a7')).map((m) => m.promotion);
  expect(choices.sort()).toEqual(['b', 'n', 'q', 'r']);
  pos.push(moveFromUci('a7a8n'));
  expect(pos.board[square('a8')]).toBe('N');
});

test('checkmate and stalemate', () => {
  const mate = play(Position.fromFen(), 'f2f3', 'e7e5', 'g2g4', 'd8h4');
  expect(mate.outcome()).toEqual({ reason: 'checkmate', winner: 'b' });
  const stalemate = Position.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  expect(stalemate.outcome()).toEqual({ reason: 'stalemate', winner: null });
});

describe('insufficient material', () => {
  test.each([
    ['8/8/4k3/8/8/4K3/8/8 w - - 0 1', true],
    ['8/8/4k3/8/8/4KB2/8/8 w - - 0 1', true],
    ['8/8/4k3/8/8/4KN2/8/8 w - - 0 1', true],
    ['8/8/3bk3/8/8/4KB2/8/8 w - - 0 1', false], // bishops on different colors
    ['8/8/4k1b1/8/8/4KB2/8/8 w - - 0 1', true], // the same color
    ['8/8/4k3/8/8/4KR2/8/8 w - - 0 1', false],
  ])('%s', (fen, draw) => {
    expect(Position.fromFen(fen).insufficientMaterial()).toBe(draw);
  });
});

test('fifty moves and repetition', () => {
  expect(Position.fromFen('8/8/4k3/8/8/4KR2/8/8 w - - 100 80').outcome()?.reason).toBe(
    'fifty-move rule',
  );
  const pos = Position.fromFen();
  for (let i = 0; i < 2; i++) play(pos, 'g1f3', 'g8f6', 'f3g1', 'f6g8');
  expect(pos.outcome()?.reason).toBe('threefold repetition');
});

test('a clone keeps the repetition history, apart from the original', () => {
  const pos = play(Position.fromFen(), 'g1f3', 'g8f6', 'f3g1', 'f6g8');
  const clone = pos.clone();
  expect(clone.repetitions()).toBe(2);
  play(clone, 'g1f3');
  expect(pos.fen()).not.toBe(clone.fen());
});

test.each([
  [START_FEN, 'g1f3', 'Nf3'],
  [START_FEN, 'e2e4', 'e4'],
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1', 'O-O'],
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1c1', 'O-O-O'],
  ['4k3/8/8/8/8/8/8/R4RK1 w - - 0 1', 'a1d1', 'Rad1'], // file disambiguation
  ['4k3/R7/8/8/8/8/8/R3K3 w Q - 0 1', 'a1a4', 'R1a4'], // rank disambiguation
  ['7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7a8q', 'a8=Q+'],
  ['6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1', 'e1e8', 'Re8#'],
  ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6', 'exd6'],
])('SAN in %s: %s is %s', (fen, move, san) => {
  expect(Position.fromFen(fen).san(moveFromUci(move))).toBe(san);
});

test.each(['', 'e2', 'i1a1', 'a9a1', 'e2e4k'])('"%s" is not a move', (text) => {
  expect(() => moveFromUci(text)).toThrow();
});
