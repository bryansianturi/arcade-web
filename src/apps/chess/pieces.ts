/**
 * The pieces as paths in a 100-unit box centred on (0, 0), from the Python version's
 * draw_piece. Shared by the board (canvas), the cover and the promotion picker (SVG).
 */
export type Kind = 'p' | 'r' | 'n' | 'b' | 'q' | 'k';

export interface Part {
  d: string;
  /** "eye": filled with the outline color. "line": outline only. */
  mark?: 'eye' | 'line';
}

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const rect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

const BASE: Part = { d: rect(-28, 30, 56, 10, 4) };

const SHAPES: Record<Kind, Part[]> = {
  p: [{ d: 'M-20 30H20L9 2H-9Z' }, { d: rect(-15, -2, 30, 8, 3) }, { d: circle(0, -14, 14) }],
  r: [{ d: 'M-19 30H19L15-14H-15Z' }, { d: 'M-25-14H25V-34H15V-26H5V-34H-5V-26H-15V-34H-25Z' }],
  n: [
    {
      d: 'M24 30H-18L-12 14L2 0L-12-4L-26-10L-30-18L-20-28L-4-34L2-44L8-34L20-22L26 0Z',
    },
    { d: circle(-8, -20, 3.5), mark: 'eye' },
  ],
  b: [
    { d: 'M-17 30H17L8 0H-8Z' },
    { d: rect(-14, -4, 28, 8, 3) },
    { d: 'M0-42L13-24L12-10L0-4L-12-10L-13-24Z' },
    { d: 'M-3-26L6-16', mark: 'line' },
    { d: circle(0, -44, 4) },
  ],
  q: [
    { d: 'M-20 30H20L12-4H-12Z' },
    { d: 'M-22-4H22L28-32L13-16L0-38L-13-16L-28-32Z' },
    { d: circle(-28, -34, 5) },
    { d: circle(0, -40, 5) },
    { d: circle(28, -34, 5) },
  ],
  k: [
    { d: 'M-20 30H20L13-6H-13Z' },
    { d: rect(-19, -24, 38, 18, 8) },
    { d: rect(-3.5, -46, 7, 22, 1) },
    { d: rect(-11, -40, 22, 7, 1) },
  ],
};

/** Parts in painting order: later ones cover earlier outlines. */
export const parts = (kind: Kind): Part[] => [BASE, ...SHAPES[kind]];

export const PIECE_COLORS = {
  w: { fill: '#fdf7eb', line: '#543a28' },
  b: { fill: '#32241d', line: '#e0c8a8' },
} as const;

export const NAMES: Record<Kind, string> = {
  p: 'pawn',
  r: 'rook',
  n: 'knight',
  b: 'bishop',
  q: 'queen',
  k: 'king',
};
