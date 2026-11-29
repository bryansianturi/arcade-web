/** Snake rules: movement, turning, growth, collisions and speed. */
import { randomInt, type Rng } from '../../framework/rng';

export interface Point {
  x: number;
  y: number;
}
export type Direction = Readonly<Point>;

export const UP: Direction = { x: 0, y: -1 };
export const DOWN: Direction = { x: 0, y: 1 };
export const LEFT: Direction = { x: -1, y: 0 };
export const RIGHT: Direction = { x: 1, y: 0 };

export const START_SPEED = 7; // moves per second
export const SPEED_PER_FOOD = 0.35;
export const MAX_SPEED = 20;
const START_LENGTH = 3;
const MAX_QUEUED_TURNS = 2;

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/**
 * The snake moves one cell every 1 / speed seconds. Turns are queued, so two quick
 * presses (up, then left) both register between moves.
 */
export class SnakeGame {
  body: Point[];
  previous: Point[];
  direction: Direction = RIGHT;
  food: Point | null;
  score = 0;
  speed = START_SPEED;
  alive = true;
  won = false;
  /** 0 to 1 towards the next move. */
  progress = 0;
  #turns: Direction[] = [];

  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly wrap: boolean,
    private readonly rng: Rng,
  ) {
    const x = Math.floor(cols / 2);
    const y = Math.floor(rows / 2);
    this.body = Array.from({ length: START_LENGTH }, (_, i) => ({ x: x - i, y }));
    this.previous = [...this.body];
    this.food = this.#spawnFood();
  }

  get head(): Point {
    return this.body[0]!;
  }

  get queued(): number {
    return this.#turns.length;
  }

  /** Queue a turn. Reversing into yourself is ignored. */
  turn(direction: Direction): void {
    const last = this.#turns.at(-1) ?? this.direction;
    const reverse = { x: -last.x, y: -last.y };
    if (same(direction, last) || same(direction, reverse)) return;
    if (this.#turns.length < MAX_QUEUED_TURNS) this.#turns.push(direction);
  }

  update(dt: number): void {
    if (!this.alive) return;
    this.progress += dt * this.speed;
    while (this.progress >= 1 && this.alive) {
      this.progress -= 1;
      this.step();
    }
  }

  /** Move one cell. */
  step(): void {
    if (!this.alive) return;
    this.direction = this.#turns.shift() ?? this.direction;
    this.previous = [...this.body];
    let x = this.head.x + this.direction.x;
    let y = this.head.y + this.direction.y;
    if (this.wrap) {
      x = (x + this.cols) % this.cols;
      y = (y + this.rows) % this.rows;
    } else if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) {
      this.alive = false;
      return;
    }
    const head = { x, y };
    const eating = this.food !== null && same(head, this.food);
    // The tail moves out of the way unless the snake is growing.
    const blocking = eating ? this.body : this.body.slice(0, -1);
    if (blocking.some((cell) => same(cell, head))) {
      this.alive = false;
      return;
    }
    this.body.unshift(head);
    if (!eating) {
      this.body.pop();
      return;
    }
    this.score += 1;
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_PER_FOOD);
    this.food = this.#spawnFood();
    if (this.food === null) {
      this.won = true; // the snake fills the whole board
      this.alive = false;
    }
  }

  #spawnFood(): Point | null {
    const taken = new Set(this.body.map((c) => c.y * this.cols + c.x));
    const free = [];
    for (let i = 0; i < this.cols * this.rows; i++) if (!taken.has(i)) free.push(i);
    if (!free.length) return null;
    const cell = free[randomInt(this.rng, free.length)]!;
    return { x: cell % this.cols, y: Math.floor(cell / this.cols) };
  }
}
