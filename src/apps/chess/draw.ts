/** Painting the wooden board, its marks and the pieces. */
import { FILES, colorOf, type Move, type Position } from './logic';
import { PIECE_COLORS, parts, type Kind } from './pieces';

export const SQUARE = 80;
const FRAME = 24;
export const FIELD = { width: SQUARE * 8 + FRAME * 2, height: SQUARE * 8 + FRAME * 2 };

const LIGHT = '#ead5b0';
const DARK = '#a87751';
const WOOD = '#422d20';
const WOOD_INK = '#d6bc96';
const SELECT = '#f7c434';
const CHECK = '#ef4444';
const CURSOR = '#3b82f6';
const MARK = 'rgb(40 24 12 / 40%)';

/** The top left corner of a square. */
export function squareCorner(sq: number, flipped: boolean) {
  const file = sq % 8;
  const rank = Math.floor(sq / 8);
  const col = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  return { x: FRAME + col * SQUARE, y: FRAME + row * SQUARE };
}

/** The square at a point in field units. */
export function squareAt(x: number, y: number, flipped: boolean): number | undefined {
  const col = Math.floor((x - FRAME) / SQUARE);
  const row = Math.floor((y - FRAME) / SQUARE);
  if (col < 0 || col > 7 || row < 0 || row > 7) return undefined;
  return flipped ? row * 8 + (7 - col) : (7 - row) * 8 + col;
}

export function drawPiece(
  context: CanvasRenderingContext2D,
  piece: string,
  x: number,
  y: number,
  size: number,
): void {
  const { fill, line } = PIECE_COLORS[colorOf(piece)];
  context.save();
  context.translate(x, y);
  context.scale(size / 100, size / 100);
  context.lineWidth = 2.6;
  context.lineJoin = 'round';
  context.strokeStyle = line;
  for (const part of parts(piece.toLowerCase() as Kind)) {
    const path = new Path2D(part.d);
    if (part.mark !== 'line') {
      context.fillStyle = part.mark === 'eye' ? line : fill;
      context.fill(path);
    }
    context.stroke(path);
  }
  context.restore();
}

export interface BoardScene {
  position: Position;
  flipped: boolean;
  selected: number | null;
  targets: Move[];
  /** The keyboard cursor, if shown. */
  cursor?: number;
  drag?: { from: number; x: number; y: number };
}

function disc(context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

export function drawBoard(context: CanvasRenderingContext2D, scene: BoardScene): void {
  const { position, flipped, selected, targets, cursor, drag } = scene;
  context.fillStyle = WOOD;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = WOOD_INK;
  context.font = '600 17px Inter, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const middle = FRAME + i * SQUARE + SQUARE / 2;
    context.fillText(FILES[flipped ? 7 - i : i]!, middle, FIELD.height - FRAME / 2);
    context.fillText(String(flipped ? i + 1 : 8 - i), FRAME / 2, middle);
  }

  const last = position.history.at(-1);
  const check = position.inCheck() ? position.kingSquare(position.turn) : -1;
  for (let sq = 0; sq < 64; sq++) {
    const { x, y } = squareCorner(sq, flipped);
    context.fillStyle = ((sq % 8) + Math.floor(sq / 8)) % 2 === 1 ? LIGHT : DARK;
    context.fillRect(x, y, SQUARE, SQUARE);
    const moved = last && (sq === last.start || sq === last.end);
    if (moved || sq === selected) {
      context.globalAlpha = sq === selected ? 0.6 : 0.38;
      context.fillStyle = SELECT;
      context.fillRect(x, y, SQUARE, SQUARE);
      context.globalAlpha = 1;
    }
    if (sq === check) {
      context.globalAlpha = 0.75;
      disc(context, x + SQUARE / 2, y + SQUARE / 2, SQUARE * 0.48, CHECK);
      context.globalAlpha = 1;
    }
  }

  for (const move of targets) {
    const { x, y } = squareCorner(move.end, flipped);
    const moving = position.board[move.start]!.toLowerCase();
    const capture =
      position.board[move.end] !== '.' || (moving === 'p' && move.end === position.ep);
    if (capture) {
      // A ring around the piece that can be taken.
      context.strokeStyle = MARK;
      context.lineWidth = 6;
      context.beginPath();
      context.arc(x + SQUARE / 2, y + SQUARE / 2, SQUARE * 0.45, 0, Math.PI * 2);
      context.stroke();
    } else disc(context, x + SQUARE / 2, y + SQUARE / 2, SQUARE * 0.15, MARK);
  }

  if (cursor !== undefined) {
    const { x, y } = squareCorner(cursor, flipped);
    context.strokeStyle = CURSOR;
    context.lineWidth = 5;
    context.beginPath();
    context.roundRect(x + 4, y + 4, SQUARE - 8, SQUARE - 8, 6);
    context.stroke();
  }

  position.board.forEach((piece, sq) => {
    if (piece === '.' || sq === drag?.from) return;
    const { x, y } = squareCorner(sq, flipped);
    drawPiece(context, piece, x + SQUARE / 2, y + SQUARE / 2, SQUARE);
  });
  if (drag) drawPiece(context, position.board[drag.from]!, drag.x, drag.y, SQUARE * 1.1);
}
