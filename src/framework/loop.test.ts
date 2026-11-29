// FixedStep is ported from tests/test_replay.py; the loop replaces main.py's frame loop.
import { expect, test } from 'vitest';
import { FixedStep, MAX_STEPS_PER_FRAME, createLoop, type Scheduler } from './loop';

test('fixed step accumulates', () => {
  const stepper = new FixedStep(0.01);
  expect(stepper.steps(0.005)).toBe(0);
  expect(stepper.steps(0.0075)).toBe(1);
  expect(stepper.alpha).toBeCloseTo(0.25);
  expect(stepper.steps(10)).toBe(MAX_STEPS_PER_FRAME); // no spiral after a hitch
});

function harness(update: () => void = () => {}) {
  let next: ((ms: number) => void) | null = null;
  const scheduler: Scheduler = {
    request: (callback) => {
      next = callback;
      return 1;
    },
    cancel: () => {
      next = null;
    },
  };
  const log = { updates: 0, renders: [] as number[] };
  const loop = createLoop({
    step: 0.01,
    scheduler,
    update: (dt) => {
      expect(dt).toBe(0.01);
      log.updates += 1;
      update();
    },
    render: (alpha) => log.renders.push(alpha),
  });
  const frame = (ms: number) => {
    const callback = next;
    next = null;
    callback?.(ms);
  };
  return { loop, log, frame, pending: () => next !== null };
}

test('each frame runs whole steps then renders with the remainder', () => {
  const { loop, log, frame } = harness();
  loop.start();
  frame(1000); // the first frame only draws
  expect([log.updates, log.renders.length]).toEqual([0, 1]);
  frame(1025);
  expect(log.updates).toBe(2);
  expect(log.renders[1]).toBeCloseTo(0.5);
});

test('long frames are clamped', () => {
  const { loop, log, frame } = harness();
  loop.start();
  frame(0);
  frame(60_000);
  expect(log.updates).toBeLessThanOrEqual(10); // 0.1 s at most
});

test('time spent stopped is not simulated', () => {
  const { loop, log, frame, pending } = harness();
  loop.start();
  frame(0);
  frame(20);
  loop.stop();
  expect([loop.running, pending()]).toEqual([false, false]);
  loop.start();
  frame(5000);
  expect(log.updates).toBe(2);
});

test('starting twice schedules one chain, and stopping inside update ends it', () => {
  const run = harness(() => run.loop.stop());
  run.loop.start();
  run.loop.start();
  run.frame(0);
  run.frame(50);
  expect(run.log.updates).toBe(1);
  expect(run.pending()).toBe(false);
});

test('a throwing update ends the loop and lets the error surface', () => {
  const { loop, frame, pending } = harness(() => {
    throw new Error('kaboom');
  });
  loop.start();
  frame(0);
  expect(() => frame(50)).toThrow('kaboom');
  expect(pending()).toBe(false);
});
