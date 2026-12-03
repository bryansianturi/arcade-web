// Proof that Snake replays are deterministic: the framework loop with uneven frames, a round
// trip through storage, and playback under completely different frame timing.
import { describe, expect, test } from 'vitest';
import { createLoop, type Scheduler } from '../../framework/loop';
import { replaysDoc, type Replay, type Replays } from '../../framework/replay';
import { createRng, randomInt, type Rng } from '../../framework/rng';
import { Store } from '../../framework/storage';
import { DOWN, LEFT, RIGHT, UP, type Direction, type SnakeGame } from './logic';
import { SnakeSession, type SessionHost } from './session';

function backend() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

/** A session whose replays really are saved to and read from storage. */
function visit(storage: ReturnType<typeof backend>, seed: number) {
  const store = new Store(() => storage);
  const read = () => store.read<Replays>('replays/snake', replaysDoc);
  const host: SessionHost = {
    newSeed: () => seed,
    today: () => '2026-12-01',
    submitScore: () => true,
    unlock: () => {},
    bestReplay: (variant) => read()[variant],
    offerReplay: (replay) =>
      store.write('replays/snake', replaysDoc, { ...read(), [replay.variant]: replay }),
  };
  return { session: new SnakeSession(host, false), read };
}

/** Run the framework's loop with frames of uneven length until `done`. */
function frames(session: SnakeSession, times: Rng, done: () => boolean, steer?: () => void) {
  let next: ((ms: number) => void) | undefined;
  const scheduler: Scheduler = {
    request: (callback) => ((next = callback), 1),
    cancel: () => (next = undefined),
  };
  let steps = 0;
  const loop = createLoop({
    scheduler,
    update: () => {
      if (steps++ % 18 === 0) steer?.();
      session.step();
      if (done()) loop.stop();
    },
    render: () => {},
  });
  loop.start();
  let ms = 0;
  const lengths = [1000 / 30, 1000 / 60, 1000 / 60, 1000 / 144, 50, 250];
  for (let i = 0; i < 100_000 && next; i++) {
    ms += lengths[randomInt(times, lengths.length)]!;
    const frame = next;
    next = undefined;
    frame(ms);
  }
  expect(done()).toBe(true);
}

function bot(session: SnakeSession, rng: Rng) {
  const { head, food, direction } = session.game;
  const moves: Direction[] = [RIGHT, LEFT, DOWN, UP];
  const target = food ?? { x: 0, y: 0 };
  const back = (d: Direction) => d.x === -direction.x && d.y === -direction.y;
  let options = moves.filter(
    (d) => ((target.x - head.x) * d.x > 0 || (target.y - head.y) * d.y > 0) && !back(d),
  );
  if (!options.length) options = moves.filter((d) => d !== direction && !back(d));
  if (rng() < 0.05) options = moves;
  session.turn(options[randomInt(rng, options.length)]!);
}

const state = (game: SnakeGame) => ({
  body: game.body,
  food: game.food,
  score: game.score,
  speed: game.speed,
  progress: game.progress,
  direction: game.direction,
  alive: game.alive,
});

/** Play a run live; returns where it ended and what was stored. */
function record(seed: number) {
  const storage = backend();
  const { session, read } = visit(storage, seed);
  const steering = createRng(seed + 1);
  session.start();
  frames(
    session,
    createRng(seed + 2),
    () => session.mode === 'over',
    () => bot(session, steering),
  );
  return { storage, end: state(session.game), replay: read().walls! };
}

/** Watch the stored run in a new visit, with other frame times and a different live seed. */
function watch(storage: ReturnType<typeof backend>, frameSeed: number) {
  const { session } = visit(storage, 999_999);
  expect(session.watch()).toBe(true);
  const game = session.game;
  frames(session, createRng(frameSeed), () => session.mode === 'ready');
  return state(game);
}

describe('replays are deterministic', () => {
  test.each([1, 2, 3, 2024, 4_294_967_295])('seed %i', (seed) => {
    const run = record(seed);
    expect(run.end.score).toBeGreaterThan(0);
    expect(run.replay.commands.length).toBeGreaterThan(5);
    expect(watch(run.storage, 71)).toEqual(run.end);
    expect(watch(run.storage, 72)).toEqual(run.end); // and again
  });

  test('the proof notices a changed replay', () => {
    const run = record(2024);
    const store = new Store(() => run.storage);
    const replay = run.replay;
    const changed: Replay = { ...replay, commands: replay.commands.slice(1) };
    store.write('replays/snake', replaysDoc, { walls: changed });
    expect(watch(run.storage, 71)).not.toEqual(run.end);
  });

  // Stored replays only stay true if the rules and the generator don't change. If this
  // fails because they changed on purpose, old replays must be discarded: raise
  // replaysDoc.version and have its parser drop version 1 Snake replays.
  test('a recorded run still ends the same way', () => {
    const storage = backend();
    const golden: Replay = {
      seed: 50,
      ticks: 500,
      score: 1,
      variant: 'walls',
      step: 1 / 120,
      date: '2026-12-01',
      commands: [
        [220, 'turn', 'down'],
        [300, 'turn', 'left'],
        [380, 'turn', 'up'],
      ],
    };
    new Store(() => storage).write('replays/snake', replaysDoc, { walls: golden });
    expect(watch(storage, 5)).toEqual({
      // It ate the first apple, so the second one's place depends on the generator too.
      body: [
        { x: 22, y: 7 },
        { x: 22, y: 8 },
        { x: 22, y: 9 },
        { x: 22, y: 10 },
      ],
      food: { x: 5, y: 2 },
      score: 1,
      alive: true,
      direction: { x: 0, y: -1 },
      // Speed and the part-way step catch rule changes too small to move a cell.
      speed: 7.35,
      progress: 0.0737500000000044,
    });
  });
});
