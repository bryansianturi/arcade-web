// The behaviour of apps/snake/app.py, from test_snake.py and test_replay.py plus the
// start screen, pause and achievement rules in app.py.
import { describe, expect, test } from 'vitest';
import type { Replay } from '../../framework/replay';
import { createRng, randomInt } from '../../framework/rng';
import { DOWN, LEFT, RIGHT, UP, type Direction } from './logic';
import { SnakeSession, type SessionHost } from './session';

function host(seed = 2024) {
  const log = {
    scores: [] as [number, string][],
    unlocked: new Set<string>(),
    replays: new Map<string, Replay>(),
  };
  const api: SessionHost = {
    newSeed: () => seed,
    submitScore: (score, variant) => {
      log.scores.push([score, variant]);
      return true;
    },
    unlock: (id) => void log.unlocked.add(id),
    bestReplay: (variant) => log.replays.get(variant),
    offerReplay: (replay) => void log.replays.set(replay.variant, replay),
    today: () => '2026-11-30',
  };
  return { api, log };
}

function run(session: SnakeSession, steps: number): void {
  for (let i = 0; i < steps; i++) session.step();
}

test('it starts ready, and nothing moves until asked', () => {
  const session = new SnakeSession(host().api, false);
  const head = session.game.head;
  run(session, 500);
  expect([session.mode, session.game.head]).toEqual(['ready', head]);
});

test('a direction starts the game already turning', () => {
  const session = new SnakeSession(host().api, false);
  session.start(UP);
  run(session, 20);
  expect([session.mode, session.game.direction]).toEqual(['playing', UP]);
});

test('the score is saved for the mode that was played', () => {
  const { api, log } = host();
  const session = new SnakeSession(api, false);
  session.start();
  session.game.score = 7;
  session.game.alive = false;
  session.step();
  expect([session.mode, session.newBest]).toEqual(['over', true]);
  expect(log.scores).toEqual([[7, 'walls']]);
  session.setWrap(true);
  expect([session.mode, session.variant, session.game.wrap]).toEqual(['ready', 'wrap', true]);
});

test('a score of zero is neither saved nor kept as a replay', () => {
  const { api, log } = host();
  const session = new SnakeSession(api, false);
  session.start();
  session.game.alive = false;
  session.step();
  expect([session.newBest, log.scores, log.replays.size]).toEqual([false, [], 0]);
});

test('after a pause the game waits for the player to continue', () => {
  const session = new SnakeSession(host().api, false);
  session.start();
  session.pause();
  const head = session.game.head;
  run(session, 200);
  expect([session.mode, session.game.head]).toEqual(['paused', head]);
  session.resume();
  run(session, 200);
  expect(session.game.head).not.toEqual(head);
});

describe('achievements', () => {
  const reach = (score: number, wrap: boolean) => {
    const { api, log } = host();
    const session = new SnakeSession(api, wrap);
    session.start();
    session.game.score = score;
    session.step();
    return [...log.unlocked].sort();
  };

  test('unlock at their scores', () => {
    expect(reach(0, false)).toEqual([]);
    expect(reach(1, false)).toEqual(['first_bite']);
    expect(reach(20, false)).toEqual(['first_bite', 'walls_20']);
    expect(reach(50, true)).toEqual(['first_bite', 'score_25', 'score_50']);
  });
});

/** Steers toward the food, with the odd random wobble. */
function bot(session: SnakeSession, rng: () => number): void {
  const { head, food, direction } = session.game;
  const moves: Direction[] = [RIGHT, LEFT, DOWN, UP];
  const target = food ?? { x: 0, y: 0 };
  const opposite = (d: Direction) => d.x === -direction.x && d.y === -direction.y;
  let options = moves.filter(
    (d) => ((target.x - head.x) * d.x > 0 || (target.y - head.y) * d.y > 0) && !opposite(d),
  );
  if (!options.length) options = moves.filter((d) => d !== direction && !opposite(d));
  if (rng() < 0.05) options = moves;
  session.turn(options[randomInt(rng, options.length)]!);
}

test('the best run replays identically', () => {
  const { api, log } = host();
  const session = new SnakeSession(api, false);
  const rng = createRng(5);
  session.start();
  for (let tick = 0; tick < 100_000 && session.mode === 'playing'; tick++) {
    // About once per move, like the Python bot's every seventh frame: deciding more
    // often queues turns it didn't intend.
    if (tick % 18 === 0) bot(session, rng);
    session.step();
  }
  expect(session.mode).toBe('over');
  const live = session.game;
  expect(live.score).toBeGreaterThan(3);
  expect(log.replays.get('walls')?.score).toBe(live.score);

  const unlocked = log.unlocked.size;
  log.unlocked.clear();
  expect(session.watch()).toBe(true);
  const replayed = session.game;
  for (let tick = 0; tick < 100_000 && session.mode === 'replay'; tick++) {
    session.turn(UP); // live input is ignored while watching
    session.step();
  }
  expect(session.mode).toBe('ready');
  expect([replayed.score, replayed.body, replayed.alive]).toEqual([
    live.score,
    live.body,
    live.alive,
  ]);
  expect([unlocked > 0, log.unlocked.size, log.scores.length]).toEqual([true, 0, 1]);
});

test('there is nothing to watch without a replay', () => {
  const session = new SnakeSession(host().api, false);
  expect([session.watch(), session.mode]).toEqual([false, 'ready']);
});
