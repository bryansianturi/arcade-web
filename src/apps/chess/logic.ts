/**
 * Chess rules. Squares are 0..63 with square = rank * 8 + file (a1 = 0, h8 = 63).
 * Pieces are letters, uppercase for White and lowercase for Black; "." is empty.
 * Full rules: castling, en passant, promotion, check, mate, stalemate and the draws
 * (fifty moves, threefold repetition, insufficient material).
 */
export type Color = 'w' | 'b';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const FILES = 'abcdefgh';
export const PROMOTIONS = 'qrbn';

export interface Move {
  start: number;
  end: number;
  /** A lowercase piece letter, or "". */
  promotion: string;
}

export const square = (name: string): number => (Number(name[1]) - 1) * 8 + FILES.indexOf(name[0]!);
export const squareName = (sq: number): string => `${FILES[sq % 8]}${Math.floor(sq / 8) + 1}`;
export const colorOf = (piece: string): Color => (piece < 'a' ? 'w' : 'b');
export const other = (color: Color): Color => (color === 'w' ? 'b' : 'w');
export const uci = (move: Move): string =>
  squareName(move.start) + squareName(move.end) + move.promotion;
export const sameMove = (a: Move, b: Move): boolean =>
  a.start === b.start && a.end === b.end && a.promotion === b.promotion;

export function moveFromUci(text: string): Move {
  const found = /^([a-h][1-8])([a-h][1-8])([qrbn]?)$/.exec(text);
  if (!found) throw new Error(`Not a move: "${text}"`);
  return { start: square(found[1]!), end: square(found[2]!), promotion: found[3]! };
}

type Step = readonly [file: number, rank: number];
const KNIGHT: Step[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING: Step[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const STRAIGHT: Step[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONAL: Step[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** The squares from `sq` repeating one step, up to the edge or `limit`. */
function walk(sq: number, [df, dr]: Step, limit = 7): number[] {
  const squares: number[] = [];
  let file = (sq % 8) + df;
  let rank = Math.floor(sq / 8) + dr;
  while (squares.length < limit && file >= 0 && file < 8 && rank >= 0 && rank < 8) {
    squares.push(rank * 8 + file);
    file += df;
    rank += dr;
  }
  return squares;
}

const table = <T>(make: (sq: number) => T) => Array.from({ length: 64 }, (_, sq) => make(sq));
const KNIGHT_MOVES = table((sq) => KNIGHT.flatMap((s) => walk(sq, s, 1)));
const KING_MOVES = table((sq) => KING.flatMap((s) => walk(sq, s, 1)));
const ROOK_RAYS = table((sq) => STRAIGHT.map((s) => walk(sq, s)));
const BISHOP_RAYS = table((sq) => DIAGONAL.map((s) => walk(sq, s)));
const QUEEN_RAYS = table((sq) => [...ROOK_RAYS[sq]!, ...BISHOP_RAYS[sq]!]);

export interface Outcome {
  reason: string;
  winner: Color | null;
}

interface Undo {
  move: Move;
  piece: string;
  captured: string;
  capturedSq: number;
  castling: string;
  ep: number | null;
  halfmove: number;
}

export class Position {
  board: string[] = Array<string>(64).fill('.');
  turn: Color = 'w';
  castling = 'KQkq';
  /** The en passant target square. */
  ep: number | null = null;
  halfmove = 0;
  fullmove = 1;
  #stack: Undo[] = [];
  /** Position keys, for repetition. */
  #keys: string[] = [];

  static fromFen(fen: string = START_FEN): Position {
    const [rows = '', turn, castling = '-', ep = '-', halfmove, fullmove] = fen.split(' ');
    const pos = new Position();
    rows.split('/').forEach((row, i) => {
      let file = 0;
      for (const char of row) {
        if (char >= '1' && char <= '8') file += Number(char);
        else pos.board[(7 - i) * 8 + file++] = char;
      }
    });
    pos.turn = turn === 'w' ? 'w' : 'b';
    pos.castling = castling === '-' ? '' : castling;
    pos.ep = ep === '-' ? null : square(ep);
    pos.halfmove = Number(halfmove ?? 0);
    pos.fullmove = Number(fullmove ?? 1);
    pos.#keys.push(pos.key());
    return pos;
  }

  fen(): string {
    const rows = [];
    for (let rank = 7; rank >= 0; rank--) {
      const row = this.board.slice(rank * 8, rank * 8 + 8).join('');
      rows.push(row.replace(/\.+/g, (empty) => String(empty.length)));
    }
    const ep = this.ep === null ? '-' : squareName(this.ep);
    const rights = this.castling || '-';
    return `${rows.join('/')} ${this.turn} ${rights} ${ep} ${this.halfmove} ${this.fullmove}`;
  }

  /** Identity for repetition: placement, side, castling and en passant. */
  key(): string {
    return `${this.board.join('')}${this.turn}${this.castling}:${this.ep}`;
  }

  /** A copy with the repetition history but nothing to undo. */
  clone(): Position {
    const copy = Position.fromFen(this.fen());
    copy.#keys = [...this.#keys];
    return copy;
  }

  get history(): Move[] {
    return this.#stack.map((u) => u.move);
  }

  kingSquare(color: Color): number {
    return this.board.indexOf(color === 'w' ? 'K' : 'k');
  }

  attacked(sq: number, by: Color): boolean {
    const b = this.board;
    const white = by === 'w';
    // A pawn attacking `sq` stands one rank behind it.
    const rank = Math.floor(sq / 8) + (white ? -1 : 1);
    if (rank >= 0 && rank < 8) {
      const pawn = white ? 'P' : 'p';
      for (const file of [(sq % 8) - 1, (sq % 8) + 1]) {
        if (file >= 0 && file < 8 && b[rank * 8 + file] === pawn) return true;
      }
    }
    const knight = white ? 'N' : 'n';
    for (const t of KNIGHT_MOVES[sq]!) if (b[t] === knight) return true;
    const king = white ? 'K' : 'k';
    for (const t of KING_MOVES[sq]!) if (b[t] === king) return true;
    const slides = [
      [ROOK_RAYS[sq]!, white ? 'RQ' : 'rq'],
      [BISHOP_RAYS[sq]!, white ? 'BQ' : 'bq'],
    ] as const;
    for (const [rays, pieces] of slides) {
      for (const ray of rays) {
        for (const t of ray) {
          if (b[t] === '.') continue;
          if (pieces.includes(b[t]!)) return true;
          break;
        }
      }
    }
    return false;
  }

  inCheck(color: Color = this.turn): boolean {
    return this.attacked(this.kingSquare(color), other(color));
  }

  pseudoMoves(capturesOnly = false): Move[] {
    const b = this.board;
    const us = this.turn;
    const moves: Move[] = [];
    for (let sq = 0; sq < 64; sq++) {
      const piece = b[sq]!;
      if (piece === '.' || colorOf(piece) !== us) continue;
      const kind = piece.toUpperCase();
      if (kind === 'P') this.#pawnMoves(sq, capturesOnly, moves);
      else if (kind === 'N' || kind === 'K') {
        for (const end of (kind === 'N' ? KNIGHT_MOVES : KING_MOVES)[sq]!) {
          const target = b[end]!;
          const take = target !== '.' && colorOf(target) !== us;
          if (take || (target === '.' && !capturesOnly)) {
            moves.push({ start: sq, end, promotion: '' });
          }
        }
        if (kind === 'K' && !capturesOnly) this.#castlingMoves(sq, moves);
      } else {
        const rays = kind === 'R' ? ROOK_RAYS : kind === 'B' ? BISHOP_RAYS : QUEEN_RAYS;
        for (const ray of rays[sq]!) {
          for (const end of ray) {
            const target = b[end]!;
            if (target === '.') {
              if (!capturesOnly) moves.push({ start: sq, end, promotion: '' });
              continue;
            }
            if (colorOf(target) !== us) moves.push({ start: sq, end, promotion: '' });
            break;
          }
        }
      }
    }
    return moves;
  }

  #pawnMoves(sq: number, capturesOnly: boolean, moves: Move[]): void {
    const b = this.board;
    const white = this.turn === 'w';
    const step = white ? 8 : -8;
    const file = sq % 8;
    const rank = Math.floor(sq / 8);
    const add = (end: number) => {
      if (Math.floor(end / 8) !== (white ? 7 : 0)) moves.push({ start: sq, end, promotion: '' });
      else for (const promotion of PROMOTIONS) moves.push({ start: sq, end, promotion });
    };
    const one = sq + step;
    if (!capturesOnly && b[one] === '.') {
      add(one);
      if (rank === (white ? 1 : 6) && b[one + step] === '.') {
        moves.push({ start: sq, end: one + step, promotion: '' });
      }
    }
    for (const df of [-1, 1]) {
      if (file + df < 0 || file + df > 7) continue;
      const end = one + df;
      const target = b[end];
      const take = target !== undefined && target !== '.' && colorOf(target) !== this.turn;
      if (take || end === this.ep) add(end);
    }
  }

  #castlingMoves(sq: number, moves: Move[]): void {
    const b = this.board;
    const white = this.turn === 'w';
    const home = white ? 4 : 60;
    const them = other(this.turn);
    if (sq !== home || this.attacked(sq, them)) return;
    // The king may not pass through, or land on, an attacked square.
    const safe = (...squares: number[]) => squares.every((t) => !this.attacked(t, them));
    const empty = (...squares: number[]) => squares.every((t) => b[t] === '.');
    if (
      this.castling.includes(white ? 'K' : 'k') &&
      empty(home + 1, home + 2) &&
      safe(home + 1, home + 2)
    ) {
      moves.push({ start: home, end: home + 2, promotion: '' });
    }
    if (
      this.castling.includes(white ? 'Q' : 'q') &&
      empty(home - 1, home - 2, home - 3) &&
      safe(home - 1, home - 2)
    ) {
      moves.push({ start: home, end: home - 2, promotion: '' });
    }
  }

  legalMoves(): Move[] {
    const us = this.turn;
    return this.pseudoMoves().filter((move) => {
      this.push(move);
      const legal = !this.inCheck(us);
      this.pop();
      return legal;
    });
  }

  legalFrom(sq: number): Move[] {
    return this.legalMoves().filter((m) => m.start === sq);
  }

  push(move: Move): void {
    const b = this.board;
    const piece = b[move.start]!;
    const pawn = piece === 'P' || piece === 'p';
    let capturedSq = move.end;
    if (pawn && move.end === this.ep) capturedSq = move.end + (piece === 'P' ? -8 : 8);
    const captured = b[capturedSq]!;
    const { castling, ep, halfmove } = this;
    this.#stack.push({ move, piece, captured, capturedSq, castling, ep, halfmove });
    b[capturedSq] = '.';
    b[move.start] = '.';
    const promoted = piece === 'P' ? move.promotion.toUpperCase() : move.promotion;
    b[move.end] = move.promotion ? promoted : piece;
    if ((piece === 'K' || piece === 'k') && Math.abs(move.end - move.start) === 2) {
      const [from, to] = castlingRook(move); // the rook jumps too
      b[to] = b[from]!;
      b[from] = '.';
    }
    this.#updateCastling(move, piece);
    this.ep = pawn && Math.abs(move.end - move.start) === 16 ? (move.start + move.end) / 2 : null;
    this.halfmove = pawn || captured !== '.' ? 0 : this.halfmove + 1;
    if (this.turn === 'b') this.fullmove += 1;
    this.turn = other(this.turn);
    this.#keys.push(this.key());
  }

  #updateCastling(move: Move, piece: string): void {
    if (!this.castling) return;
    let lost = piece === 'K' ? 'KQ' : piece === 'k' ? 'kq' : '';
    for (const [sq, right] of [
      [0, 'Q'],
      [7, 'K'],
      [56, 'q'],
      [63, 'k'],
    ] as const) {
      if (move.start === sq || move.end === sq) lost += right;
    }
    if (lost) this.castling = [...this.castling].filter((r) => !lost.includes(r)).join('');
  }

  pop(): Move {
    const u = this.#stack.pop();
    if (!u) throw new Error('No move to take back');
    this.#keys.pop();
    const b = this.board;
    const { move } = u;
    this.turn = other(this.turn);
    if (this.turn === 'b') this.fullmove -= 1;
    b[move.start] = u.piece;
    b[move.end] = '.';
    b[u.capturedSq] = u.captured;
    if ((u.piece === 'K' || u.piece === 'k') && Math.abs(move.end - move.start) === 2) {
      const [from, to] = castlingRook(move);
      b[from] = b[to]!;
      b[to] = '.';
    }
    ({ castling: this.castling, ep: this.ep, halfmove: this.halfmove } = u);
    return move;
  }

  repetitions(): number {
    const last = this.#keys.at(-1);
    let count = 0;
    for (const key of this.#keys) if (key === last) count += 1;
    return count || 1;
  }

  insufficientMaterial(): boolean {
    const pieces = this.board.filter((p) => !'.Kk'.includes(p));
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && 'BbNn'.includes(pieces[0]!)) return true;
    if (!pieces.every((p) => p === 'B' || p === 'b')) return false;
    // Bishops that all stand on one color can't give mate.
    const colors = this.board.flatMap((p, sq) =>
      p === 'B' || p === 'b' ? [((sq % 8) + Math.floor(sq / 8)) % 2] : [],
    );
    return new Set(colors).size === 1;
  }

  /** Null while the game goes on. */
  outcome(): Outcome | null {
    if (this.legalMoves().length === 0) {
      return this.inCheck()
        ? { reason: 'checkmate', winner: other(this.turn) }
        : { reason: 'stalemate', winner: null };
    }
    if (this.insufficientMaterial()) return { reason: 'insufficient material', winner: null };
    if (this.halfmove >= 100) return { reason: 'fifty-move rule', winner: null };
    if (this.repetitions() >= 3) return { reason: 'threefold repetition', winner: null };
    return null;
  }

  /** Standard algebraic notation for a legal move in this position. */
  san(move: Move): string {
    const piece = this.board[move.start]!;
    const kind = piece.toUpperCase();
    let text: string;
    if (kind === 'K' && Math.abs(move.end - move.start) === 2) {
      text = move.end > move.start ? 'O-O' : 'O-O-O';
    } else {
      const capture = this.board[move.end] !== '.' || (kind === 'P' && move.end === this.ep);
      if (kind === 'P') text = capture ? FILES[move.start % 8]! : '';
      else {
        text = kind;
        const rivals = this.legalMoves().filter(
          (m) => m.end === move.end && m.start !== move.start && this.board[m.start] === piece,
        );
        if (rivals.length) {
          const file = (sq: number) => sq % 8;
          const rank = (sq: number) => Math.floor(sq / 8);
          if (rivals.every((m) => file(m.start) !== file(move.start))) {
            text += FILES[file(move.start)];
          } else if (rivals.every((m) => rank(m.start) !== rank(move.start))) {
            text += String(rank(move.start) + 1);
          } else text += squareName(move.start);
        }
      }
      if (capture) text += 'x';
      text += squareName(move.end);
      if (move.promotion) text += `=${move.promotion.toUpperCase()}`;
    }
    this.push(move);
    if (this.inCheck()) text += this.legalMoves().length ? '+' : '#';
    this.pop();
    return text;
  }
}

function castlingRook(move: Move): [from: number, to: number] {
  return move.end > move.start
    ? [move.start + 3, move.start + 1]
    : [move.start - 4, move.start - 1];
}
