import { expect, test } from 'vitest';
import { backingSize, toField } from './canvas';

const field = { width: 480, height: 320 };

test('the backing store matches the screen pixels', () => {
  expect(backingSize(960, field, 2)).toEqual({ width: 1920, height: 1280, scale: 4 });
  expect(backingSize(480, field, 1.5)).toEqual({ width: 720, height: 480, scale: 1.5 });
  expect(backingSize(0, field, 2)).toEqual({ width: 1, height: 1, scale: 1 / 480 });
});

test('a pointer position maps to field units', () => {
  const shown = { left: 100, top: 50, width: 240, height: 160 };
  expect(toField(100, 50, shown, field)).toEqual({ x: 0, y: 0 });
  expect(toField(220, 130, shown, field)).toEqual({ x: 240, y: 160 });
});
