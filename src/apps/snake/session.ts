/** A visit to Snake: start screen, playing, game over and replays. No DOM. */
import { STEP } from '../../framework/loop';
import { Player, Recorder, type Replay } from '../../framework/replay';
import { createRng } from '../../framework/rng';
import { DOWN, LEFT, RIGHT, SnakeGame, UP, type Direction } from './logic';

export const COLS = 30;
export const ROWS = 20;

export const DIRECTIONS = { up: UP, down: DOWN, left: LEFT, right: RIGHT } as const;

export type Mode = 'ready' | 'playing' | 'paused' | 'over' | 'replay';

/** What the session needs from outside. */
export interface SessionHost {
  newSeed(): number;
  today(): string;
  submitScore(score: number, variant: string): boolean;
  unlock(id: string): void;
  bestReplay(variant: string): Replay | undefined;
  offerReplay(replay: Replay): void;
}

export class SnakeSession {
  mode: Mode = 'ready';
  newBest = false;
  player: Player | null = null;
  game!: SnakeGame;
  #recorder!: Recorder;

  constructor(
    private readonly host: SessionHost,
    public wrap: boolean,
  ) {
    this.#newGame();
  }

  get variant(): 'walls' | 'wrap' {
    return this.wrap ? 'wrap' : 'walls';
  }

  // One seeded generator drives the whole game, so seed + turns replay it exactly.
  #newGame(seed = this.host.newSeed()): void {
    this.game = new SnakeGame(COLS, ROWS, this.wrap, createRng(seed));
    this.#recorder = new Recorder(seed);
    this.player = null;
    this.newBest = false;
  }

  setWrap(wrap: boolean): void {
    this.wrap = wrap;
    this.toReady();
  }

  toReady(): void {
    this.#newGame();
    this.mode = 'ready';
  }

  start(direction?: Direction): void {
    this.#newGame();
    this.mode = 'playing';
    if (direction) this.turn(direction);
  }

  turn(direction: Direction): void {
    if (this.mode !== 'playing') return;
    this.game.turn(direction);
    const name = Object.entries(DIRECTIONS).find(([, d]) => d === direction)?.[0];
    if (name) this.#recorder.command('turn', name);
  }

  /** The framework paused: the game then waits, so it can't restart under your hands. */
  pause(): void {
    if (this.mode === 'playing') this.mode = 'paused';
  }

  resume(): void {
    if (this.mode === 'paused') this.mode = 'playing';
  }

  watch(): boolean {
    const replay = this.host.bestReplay(this.variant);
    if (!replay) return false;
    this.#newGame(replay.seed);
    this.player = new Player(replay);
    this.mode = 'replay';
    return true;
  }

  /** Advance one fixed step. */
  step(): void {
    if (this.mode === 'playing') {
      this.game.update(STEP);
      this.#recorder.advance();
      this.#achieve();
      if (!this.game.alive) this.#end();
    } else if (this.mode === 'replay' && this.player) {
      for (const [, name, arg] of this.player.commandsFor(this.player.tick)) {
        if (name === 'turn' && typeof arg === 'string' && Object.hasOwn(DIRECTIONS, arg)) {
          this.game.turn(DIRECTIONS[arg as keyof typeof DIRECTIONS]);
        }
      }
      this.game.update(STEP);
      this.player.advance();
      if (this.player.done || !this.game.alive) this.toReady();
    }
  }

  #achieve(): void {
    const { score, wrap } = this.game;
    if (score >= 1) this.host.unlock('first_bite');
    if (score >= 25) this.host.unlock('score_25');
    if (score >= 50) this.host.unlock('score_50');
    if (score >= 20 && !wrap) this.host.unlock('walls_20');
  }

  #end(): void {
    this.mode = 'over';
    const { score } = this.game;
    if (score === 0) return;
    this.newBest = this.host.submitScore(score, this.variant);
    this.host.offerReplay(this.#recorder.finish(score, this.variant, this.host.today()));
  }
}
