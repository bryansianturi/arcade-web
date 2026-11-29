/**
 * Replays: a game that takes all randomness from one seeded generator and advances in
 * fixed steps is fully described by the seed plus which commands came before which step.
 */
import { STEP } from './loop';
import { isRecord, type Doc } from './storage';

export type Arg = string | number | boolean;
/** Applied before simulation step number `tick` (from 0). */
export type Command = [tick: number, name: string, ...args: Arg[]];

export interface Replay {
  seed: number;
  /** Steps in the run. */
  ticks: number;
  score: number;
  variant: string;
  step: number;
  commands: Command[];
  date: string;
}

/** The best replay per variant. */
export type Replays = Record<string, Replay>;

const whole = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

function isCommand(value: unknown, ticks: number): value is Command {
  if (!Array.isArray(value) || value.length < 2) return false;
  const [tick, name, ...args] = value as unknown[];
  return (
    whole(tick) &&
    (tick as number) <= ticks &&
    typeof name === 'string' &&
    args.every((a) => ['string', 'number', 'boolean'].includes(typeof a))
  );
}

function isReplay(value: unknown): value is Replay {
  if (!isRecord(value) || !whole(value.ticks)) return false;
  const { seed, score, variant, step, commands, date, ticks } = value;
  return (
    typeof seed === 'number' &&
    typeof score === 'number' &&
    typeof variant === 'string' &&
    typeof step === 'number' &&
    step > 0 &&
    typeof date === 'string' &&
    Array.isArray(commands) &&
    commands.every((c) => isCommand(c, ticks as number))
  );
}

export const replaysDoc: Doc<Replays> = {
  version: 1,
  fallback: () => ({}),
  parse: (data) =>
    isRecord(data)
      ? Object.fromEntries(
          Object.entries(data).filter((e): e is [string, Replay] => isReplay(e[1])),
        )
      : undefined,
};

/** The replays with this run kept, or undefined if the stored one is at least as good. */
export function offerReplay(
  replays: Replays,
  replay: Replay,
  order: 'higher' | 'lower',
): Replays | undefined {
  const old = replays[replay.variant]?.score;
  if (old !== undefined && (order === 'higher' ? replay.score <= old : replay.score >= old)) {
    return undefined;
  }
  return { ...replays, [replay.variant]: replay };
}

/** Collects commands, stamped with the number of steps simulated so far. */
export class Recorder {
  #tick = 0;
  #commands: Command[] = [];

  constructor(readonly seed: number) {}

  command(name: string, ...args: Arg[]): void {
    this.#commands.push([this.#tick, name, ...args]);
  }

  advance(): void {
    this.#tick += 1;
  }

  finish(score: number, variant: string, date: string): Replay {
    const commands = [...this.#commands];
    return { seed: this.seed, ticks: this.#tick, score, variant, step: STEP, commands, date };
  }
}

/** Feeds a replay's commands back, step by step. */
export class Player {
  tick = 0;
  #next = 0;

  constructor(readonly replay: Replay) {}

  /** The commands to apply before step `tick`; call with increasing ticks. */
  commandsFor(tick: number): Command[] {
    const due: Command[] = [];
    let command = this.replay.commands[this.#next];
    while (command && command[0] <= tick) {
      due.push(command);
      command = this.replay.commands[++this.#next];
    }
    return due;
  }

  advance(): void {
    this.tick += 1;
  }

  get done(): boolean {
    return this.tick >= this.replay.ticks;
  }

  get progress(): number {
    return Math.min(1, this.tick / Math.max(1, this.replay.ticks));
  }
}
