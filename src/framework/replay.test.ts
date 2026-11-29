// Ported from tests/test_replay.py (FixedStep is in loop.test.ts; whole-game playback is
// tested by each game).
import { expect, test } from 'vitest';
import { STEP } from './loop';
import { Player, Recorder, offerReplay, replaysDoc, type Replay } from './replay';

test('the recorder stamps commands with ticks', () => {
  const recorder = new Recorder(7);
  recorder.command('turn', 'left');
  recorder.advance();
  recorder.advance();
  recorder.command('fire', true);
  recorder.advance();
  const run = recorder.finish(12, 'walls', '2026-11-30');
  expect([run.ticks, run.seed, run.variant, run.step]).toEqual([3, 7, 'walls', STEP]);
  expect(run.commands).toEqual([
    [0, 'turn', 'left'],
    [2, 'fire', true],
  ]);

  const player = new Player(run);
  const seen: [number, string][] = [];
  while (!player.done) {
    for (const [, name] of player.commandsFor(player.tick)) seen.push([player.tick, name]);
    player.advance();
  }
  expect(seen).toEqual([
    [0, 'turn'],
    [2, 'fire'],
  ]);
  expect(player.progress).toBe(1);
});

const replay = (seed: number, score: number, variant = 'default'): Replay => ({
  seed,
  ticks: 10,
  score,
  variant,
  step: STEP,
  commands: [[3, 'x', 1, 'a', 2.5, false]],
  date: '',
});

test('stored replays round trip and bad ones are dropped', () => {
  const good = replay(1, 5);
  expect(replaysDoc.parse(JSON.parse(JSON.stringify({ default: good })), 1)).toEqual({
    default: good,
  });
  for (const commands of [[[1]], [[-1, 'x']], [[1, 'x', [1]]], [[11, 'x']]]) {
    expect(replaysDoc.parse({ default: { ...good, commands } }, 1)).toEqual({});
  }
  expect(replaysDoc.parse({ default: { seed: 1 } }, 1)).toEqual({});
});

test('only the best run per variant is kept', () => {
  let kept = offerReplay({}, replay(1, 5), 'higher')!;
  expect(offerReplay(kept, replay(2, 4), 'higher')).toBeUndefined();
  kept = offerReplay(kept, replay(3, 9), 'higher')!;
  kept = offerReplay(kept, replay(4, 1, 'other'), 'higher')!;
  expect([kept.default?.seed, kept.other?.seed]).toEqual([3, 4]);
  let timed = offerReplay({}, replay(1, 30), 'lower')!;
  timed = offerReplay(timed, replay(2, 20), 'lower')!;
  expect(offerReplay(timed, replay(3, 25), 'lower')).toBeUndefined();
});
