/** Rules only: no DOM, no Svelte. Randomness and time are passed in. */
import { randomInt, type Rng } from '../../framework/rng';

export const FIELD = { width: 480, height: 320 };
export const SIZE = 24;

export interface Point {
  x: number;
  y: number;
}

export interface Game extends Point {
  target: Point;
  score: number;
}

function spot(rng: Rng): Point {
  return { x: randomInt(rng, FIELD.width - SIZE), y: randomInt(rng, FIELD.height - SIZE) };
}

export function newGame(rng: Rng): Game {
  return { x: 0, y: 0, target: spot(rng), score: 0 };
}

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** Move by `direction` for `dt` seconds, and collect the target on contact. */
export function step(game: Game, direction: Point, dt: number, speed: number, rng: Rng): void {
  game.x = clamp(game.x + direction.x * speed * dt, FIELD.width - SIZE);
  game.y = clamp(game.y + direction.y * speed * dt, FIELD.height - SIZE);
  if (Math.abs(game.x - game.target.x) < SIZE && Math.abs(game.y - game.target.y) < SIZE) {
    game.score += 1;
    game.target = spot(rng);
  }
}
