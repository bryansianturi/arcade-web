import { expect, test } from 'vitest';
import { backingSize } from './canvas';

const field = { width: 480, height: 320 };

test('the backing store matches the screen pixels', () => {
  expect(backingSize(960, field, 2)).toEqual({ width: 1920, height: 1280, scale: 4 });
  expect(backingSize(480, field, 1.5)).toEqual({ width: 720, height: 480, scale: 1.5 });
  expect(backingSize(0, field, 2)).toEqual({ width: 1, height: 1, scale: 1 / 480 });
});
