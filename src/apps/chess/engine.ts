/**
 * The computer player: negamax alpha-beta with material and piece-square evaluation,
 * capture ordering, quiescence and iterative deepening under a time limit. Pure: the
 * clock (seconds) and randomness are passed in; engine.worker.ts runs it off the page.
 */
import { randomInt, type Rng } from '../../framework/rng';
import { sameMove, type Move, type Position } from './logic';

export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard'];

/** Search depth, time limit and the chance of a random move. */
export const LEVEL_SETTINGS: Record<Level, { depth: number; seconds: number; blunder: number }> = {
  easy: { depth: 1, seconds: 1, blunder: 0.3 },
  medium: { depth: 3, seconds: 2.5, blunder: 0 },
  hard: { depth: 5, seconds: 4, blunder: 0 },
};

const VALUES: Record<string, number> = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const MATE = 100_000;

/** Piece-square tables from White's point of view, as printed: rank 8 first. */
const PRINTED: Record<string, number[]> = {
  P: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5,
    10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20,
    -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  N: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10,
    0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10,
    5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  B: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0,
    -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10,
    -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  R: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0,
    0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0,
    5, 5, 0, 0, 0,
  ],
  Q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0,
    0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  K: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40,
    -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30,
    -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0,
    10, 30, 20,
  ],
};

/** The same tables with a1 first. */
export const PST: Record<string, number[]> = Object.fromEntries(
  Object.entries(PRINTED).map(([kind, values]) => [
    kind,
    values.map((_, sq) => values[(7 - Math.floor(sq / 8)) * 8 + (sq % 8)]!),
  ]),
);

/** Centipawns from the side to move's point of view. */
export function evaluate(pos: Position): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const piece = pos.board[sq]!;
    if (piece === '.') continue;
    const kind = piece.toUpperCase();
    if (piece === kind) score += VALUES[kind]! + PST[kind]![sq]!;
    else score -= VALUES[kind]! + PST[kind]![(7 - Math.floor(sq / 8)) * 8 + (sq % 8)]!;
  }
  return pos.turn === 'w' ? score : -score;
}

/** Most valuable victim first, cheapest attacker first. */
function ordered(pos: Position, moves: Move[]): Move[] {
  const key = (move: Move) => {
    const victim = pos.board[move.end]!;
    const gain =
      victim === '.'
        ? 0
        : VALUES[victim.toUpperCase()]! * 10 - VALUES[pos.board[move.start]!.toUpperCase()]!;
    return gain + (move.promotion === 'q' ? 800 : 0);
  };
  return moves
    .map((move) => [key(move), move] as const)
    .sort((a, b) => b[0] - a[0])
    .map((m) => m[1]);
}

class Timeout extends Error {}

export interface SearchStats {
  nodes: number;
  depth: number;
}

/** Searches up to `maxDepth` plies or `seconds`; answers from the last full depth. */
export function bestMove(
  pos: Position,
  maxDepth: number,
  seconds: number,
  clock: () => number,
  stats: SearchStats = { nodes: 0, depth: 0 },
): Move | null {
  const deadline = clock() + seconds;
  const work = pos.clone(); // a timeout can abandon it mid-search
  let moves = ordered(work, work.legalMoves());
  let best = moves[0];
  if (!best) return null;

  function quiesce(alpha: number, beta: number): number {
    stats.nodes += 1;
    const stand = evaluate(work);
    if (stand >= beta) return beta;
    alpha = Math.max(alpha, stand);
    const us = work.turn;
    for (const move of ordered(work, work.pseudoMoves(true))) {
      work.push(move);
      if (work.inCheck(us)) {
        work.pop();
        continue;
      }
      const score = -quiesce(-beta, -alpha);
      work.pop();
      if (score >= beta) return beta;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  }

  function search(depth: number, alpha: number, beta: number, ply: number): number {
    stats.nodes += 1;
    if (stats.nodes % 512 === 0 && clock() > deadline) throw new Timeout();
    if (work.halfmove >= 100 || work.repetitions() >= 2) return 0;
    if (depth <= 0) return quiesce(alpha, beta);
    const us = work.turn;
    let legal = 0;
    for (const move of ordered(work, work.pseudoMoves())) {
      work.push(move);
      if (work.inCheck(us)) {
        work.pop();
        continue;
      }
      legal += 1;
      const score = -search(depth - 1, -beta, -alpha, ply + 1);
      work.pop();
      if (score >= beta) return beta;
      alpha = Math.max(alpha, score);
    }
    if (legal === 0) return work.inCheck() ? -MATE + ply : 0;
    return alpha;
  }

  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      let alpha = -MATE - 1;
      let found = moves[0]!;
      for (const move of moves) {
        work.push(move);
        const score = -search(depth - 1, -MATE - 1, -alpha, 1);
        work.pop();
        if (score > alpha) [alpha, found] = [score, move];
      }
      best = found;
      stats.depth = depth;
      // Search the best move first next time.
      moves = [found, ...moves.filter((m) => !sameMove(m, found))];
      if (alpha >= MATE - 100) break; // a forced mate
    } catch (error) {
      if (!(error instanceof Timeout)) throw error;
      break;
    }
  }
  return best;
}

/** The computer's move at a level, which on Easy is sometimes random. */
export function chooseMove(
  pos: Position,
  level: Level,
  rng: Rng,
  clock: () => number,
): Move | null {
  const { depth, seconds, blunder } = LEVEL_SETTINGS[level];
  const moves = pos.legalMoves();
  if (moves.length && rng() < blunder) return moves[randomInt(rng, moves.length)]!;
  return bestMove(pos, depth, seconds, clock);
}
