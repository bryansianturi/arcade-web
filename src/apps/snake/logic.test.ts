// Ported from tests/test_snake.py (rules). The app test is in session.test.ts.
import { expect, test } from 'vitest';
import { createRng } from '../../framework/rng';
import { DOWN, LEFT, MAX_SPEED, RIGHT, START_SPEED, SnakeGame, UP, type Point } from './logic';

const cells = (...pairs: [number, number][]): Point[] => pairs.map(([x, y]) => ({ x, y }));

/** Tests place the food explicitly. */
function game(wrap = false): SnakeGame {
  const g = new SnakeGame(10, 10, wrap, createRng(0));
  g.food = null;
  return g;
}

test('initial state', () => {
  const g = new SnakeGame(10, 10, false, createRng(0));
  expect(g.body).toEqual(cells([5, 5], [4, 5], [3, 5]));
  expect([g.direction, g.alive, g.score]).toEqual([RIGHT, true, 0]);
  expect(g.food).not.toBeNull();
  expect(g.body).not.toContainEqual(g.food);
});

test('moves one cell per step', () => {
  const g = game();
  g.step();
  expect(g.body).toEqual(cells([6, 5], [5, 5], [4, 5]));
});

test('update steps by speed', () => {
  const g = game();
  g.update(0.5 / START_SPEED);
  expect(g.head).toEqual({ x: 5, y: 5 }); // half a step: not moved yet
  g.update(2 / START_SPEED);
  expect(g.head).toEqual({ x: 7, y: 5 }); // 2.5 steps in total
  expect(g.progress).toBeCloseTo(0.5, 1);
});

test('cannot reverse into itself', () => {
  const g = game();
  g.turn(LEFT);
  g.step();
  expect([g.head, g.alive]).toEqual([{ x: 6, y: 5 }, true]);
});

test('a quick double turn is queued', () => {
  const g = game();
  g.turn(UP);
  g.turn(LEFT); // a reversal of RIGHT, but valid after UP
  g.step();
  g.step();
  expect(g.body.slice(0, 2)).toEqual(cells([4, 4], [5, 4]));
});

test('the turn queue is bounded', () => {
  const g = game();
  for (const direction of [UP, LEFT, DOWN, RIGHT]) g.turn(direction);
  expect(g.queued).toBe(2);
});

test('hitting a wall kills', () => {
  const g = game();
  for (let i = 0; i < 4; i++) g.step();
  expect([g.head, g.alive]).toEqual([{ x: 9, y: 5 }, true]);
  g.step();
  expect([g.head, g.alive]).toEqual([{ x: 9, y: 5 }, false]);
});

test('wrap-around', () => {
  const g = game(true);
  for (let i = 0; i < 5; i++) g.step();
  expect([g.head, g.alive]).toEqual([{ x: 0, y: 5 }, true]);
  g.turn(UP);
  for (let i = 0; i < 6; i++) g.step();
  expect(g.head).toEqual({ x: 0, y: 9 });
});

test('eating grows, scores and speeds up', () => {
  const g = game();
  g.food = { x: 6, y: 5 };
  g.step();
  expect([g.score, g.body.length]).toEqual([1, 4]);
  expect(g.speed).toBeGreaterThan(START_SPEED);
  expect(g.food).not.toBeNull();
  expect(g.body).not.toContainEqual(g.food);
});

test('speed is capped', () => {
  const g = game();
  g.speed = MAX_SPEED - 0.1;
  g.food = { x: 6, y: 5 };
  g.step();
  expect(g.speed).toBe(MAX_SPEED);
});

test('self collision', () => {
  const g = game();
  g.body = cells([5, 5], [4, 5], [4, 4], [5, 4], [6, 4], [6, 5]);
  g.direction = UP; // into (5, 4), part of the body
  g.step();
  expect(g.alive).toBe(false);
});

test('moving into the tail is allowed', () => {
  const g = game();
  g.body = cells([5, 5], [5, 4], [4, 4], [4, 5]); // the tail moves away this step
  g.direction = LEFT;
  g.step();
  expect([g.alive, g.head]).toEqual([true, { x: 4, y: 5 }]);
});

test('filling the board wins', () => {
  const g = new SnakeGame(2, 2, false, createRng(0));
  g.body = cells([0, 0], [0, 1], [1, 1]);
  g.direction = RIGHT;
  g.food = { x: 1, y: 0 };
  g.step();
  expect([g.won, g.alive, g.score]).toEqual([true, false, 1]);
});

test('a dead snake does not move', () => {
  const g = game();
  g.alive = false;
  g.update(10);
  expect(g.head).toEqual({ x: 5, y: 5 });
});
