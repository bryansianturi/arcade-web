/** Painting the garden: lawn, fence, apple and snake. */
import type { SnakeGame, Point } from './logic';

export const CELL = 30;
const EDGE = 4; // room around the board for the fence

export const fieldSize = (cols: number, rows: number) => ({
  width: cols * CELL + 2 * EDGE,
  height: rows * CELL + 2 * EDGE,
});

type Rgb = readonly [number, number, number];

interface Garden {
  lawn: string;
  stripe: string;
  head: Rgb;
  tail: Rgb;
  fence: string;
  /** Dashes where the snake can wrap around. */
  openEdge: string;
}

const NIGHT: Garden = {
  lawn: '#173424',
  stripe: '#1b3c29',
  head: [150, 224, 94],
  tail: [70, 140, 70],
  fence: '#966c46',
  openEdge: '#6eaa6e',
};
const DAY: Garden = {
  lawn: '#bcd692',
  stripe: '#b3cf88',
  head: [33, 102, 62],
  tail: [78, 142, 82],
  fence: '#8c6240',
  openEdge: '#467846',
};
const FOOD = '#ff6384';
const DEAD: Rgb = [120, 120, 130];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const css = ([r, g, b]: Rgb) => `rgb(${r} ${g} ${b})`;

export interface Scene {
  game: SnakeGame;
  dark: boolean;
  /** 0 to 1 between the last two moves, for smooth movement. */
  blend: number;
  /** Seconds, for the apple's pulse; keep it still when motion is off. */
  clock: number;
}

function circle(context: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(x, y, r, 0, Math.PI * 2);
  context.fill();
}

function block(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x - size / 2, y - size / 2, size, size, radius);
  context.fill();
}

const center = (cell: Point) => ({ x: (cell.x + 0.5) * CELL, y: (cell.y + 0.5) * CELL });

export function drawGarden(context: CanvasRenderingContext2D, scene: Scene): void {
  const { game, clock } = scene;
  const garden = scene.dark ? NIGHT : DAY;
  const width = game.cols * CELL;
  const height = game.rows * CELL;
  context.clearRect(0, 0, width + 2 * EDGE, height + 2 * EDGE);
  context.save();
  context.translate(EDGE, EDGE);

  context.fillStyle = garden.lawn;
  context.fillRect(0, 0, width, height);
  context.fillStyle = garden.stripe;
  for (let y = 0; y < game.rows; y++) {
    for (let x = y % 2; x < game.cols; x += 2) context.fillRect(x * CELL, y * CELL, CELL, CELL);
  }

  if (game.wrap) {
    // Dashes: you can pass through.
    context.fillStyle = garden.openEdge;
    for (let x = 0; x < width; x += CELL) {
      for (const y of [-EDGE, height]) context.fillRect(x + 8, y, 14, EDGE);
    }
    for (let y = 0; y < height; y += CELL) {
      for (const x of [-EDGE, width]) context.fillRect(x, y + 8, EDGE, 14);
    }
  } else {
    // A solid fence: hitting it ends the game.
    context.strokeStyle = garden.fence;
    context.lineWidth = EDGE;
    context.strokeRect(-EDGE / 2, -EDGE / 2, width + EDGE, height + EDGE);
  }

  if (game.food) {
    const { x, y } = center(game.food);
    const r = CELL * 0.32 + Math.sin(clock * 6) * 1.5;
    circle(context, x, y + 2, r, '#bf4b63');
    circle(context, x, y, r, FOOD);
    circle(context, x - r * 0.35, y - r * 0.35, r * 0.28, '#ffb1c2');
    context.fillStyle = css(garden.head);
    context.beginPath();
    context.ellipse(x + 4.5, y - r - 3, 4.5, 3, 0, 0, Math.PI * 2);
    context.fill();
  }

  drawSnake(context, scene, garden);
  context.restore();
}

function drawSnake(context: CanvasRenderingContext2D, scene: Scene, garden: Garden): void {
  const { game, blend } = scene;
  const points = game.body.map((cell, i) => {
    let from = game.previous[i] ?? game.previous.at(-1)!;
    // Wrapped across an edge: jump, don't smear across the board.
    if (Math.abs(from.x - cell.x) > 1 || Math.abs(from.y - cell.y) > 1) from = cell;
    return center({
      x: from.x + (cell.x - from.x) * blend,
      y: from.y + (cell.y - from.y) * blend,
    });
  });
  const count = points.length;
  for (let i = count - 1; i >= 0; i--) {
    const here = points[i]!;
    let color = mix(garden.head, garden.tail, i / Math.max(1, count - 1));
    if (!game.alive) color = mix(color, DEAD, 0.6);
    context.fillStyle = css(color);
    const size = i === 0 ? CELL - 4 : CELL - 6 - Math.min(6, Math.floor(i / 6));
    block(context, here.x, here.y, size, size / 3);
    // Bridge to the next segment so the body looks continuous.
    const next = points[i + 1];
    if (next && Math.abs(next.x - here.x) <= CELL && Math.abs(next.y - here.y) <= CELL) {
      block(context, (here.x + next.x) / 2, (here.y + next.y) / 2, size, size / 3);
    }
  }

  const head = points[0]!;
  const { x: dx, y: dy } = game.direction;
  for (const side of [-1, 1]) {
    const x = head.x + dx * 5 - dy * 6 * side;
    const y = head.y + dy * 5 + dx * 6 * side;
    circle(context, x, y, 4, '#ffffff');
    if (game.alive) circle(context, x + dx * 1.5, y + dy * 1.5, 2, '#14181e');
    else {
      context.strokeStyle = '#14181e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x - 2, y - 2);
      context.lineTo(x + 2, y + 2);
      context.moveTo(x - 2, y + 2);
      context.lineTo(x + 2, y - 2);
      context.stroke();
    }
  }
}
