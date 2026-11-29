import { expect, test } from 'vitest';
import { createRng } from '../../framework/rng';
import { FIELD, SIZE, newGame, step } from './logic';

const still = { x: 0, y: 0 };

test('the same seed places the same target', () => {
  expect(newGame(createRng(3))).toEqual(newGame(createRng(3)));
});

test('moving stays inside the field', () => {
  const rng = createRng(1);
  const game = newGame(rng);
  step(game, { x: -1, y: -1 }, 100, 200, rng);
  expect([game.x, game.y]).toEqual([0, 0]);
  step(game, { x: 1, y: 1 }, 100, 200, rng);
  expect([game.x, game.y]).toEqual([FIELD.width - SIZE, FIELD.height - SIZE]);
});

test('touching the target scores once and moves it elsewhere', () => {
  const rng = createRng(2);
  const game = newGame(rng);
  game.target = { x: game.x, y: game.y };
  step(game, still, 0.01, 200, rng);
  expect(game.score).toBe(1);
  step(game, still, 0.01, 200, rng);
  expect(game.score).toBe(1);
});
