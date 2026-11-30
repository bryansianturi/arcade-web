// Ported from tests/test_calculator.py (the key-by-key model).
import { expect, test } from 'vitest';
import { Calculator, keyFor } from './logic';

function press(keys: string, calculator = new Calculator()): Calculator {
  for (const key of keys) calculator.press(key);
  return calculator;
}

test('basic flow', () => {
  const c = press('12+3*2');
  expect([c.expression, c.preview]).toEqual(['12+3×2', '18']);
  c.press('=');
  expect([c.expression, c.justEvaluated]).toEqual(['18', true]);
  expect(c.history).toEqual([{ expression: '12+3×2', result: '18' }]);
});

test('continue from a result, or start fresh', () => {
  const c = press('2+2=');
  c.press('*');
  expect(c.expression).toBe('4×');
  expect(press('7', press('2+2=')).expression).toBe('7');
});

test('operators replace each other, but allow negatives', () => {
  const c = press('5+*');
  expect(c.expression).toBe('5×');
  c.press('-'); // multiply by a negative number
  expect(c.expression).toBe('5×−');
  expect(press('2=', c).expression).toBe('−10');
  expect(press('+1=', c).expression).toBe('−9'); // results with a minus can be reused
});

test('decimal point rules', () => {
  const c = press('.5.5');
  expect(c.expression).toBe('0.55');
  expect(press('+.', c).expression).toBe('0.55+0.');
});

test('errors and recovery', () => {
  const c = press('1/0=');
  expect([c.error, c.expression]).toEqual(["Can't divide by zero", '1÷0']);
  c.press('back'); // dismisses the error only
  expect([c.error, c.expression]).toEqual([null, '1÷0']);
  const again = press('1/0=');
  again.press('4'); // typing starts over
  expect([again.error, again.expression]).toEqual([null, '4']);
});

test('open parentheses close themselves, and clear empties', () => {
  const c = press('2*(3+4=');
  expect(c.expression).toBe('14');
  c.press('back');
  expect(c.expression).toBe('');
  press('9', c).press('clear');
  expect([c.expression, c.preview]).toEqual(['', null]);
});

test('large results can be used again', () => {
  const c = press('10^20=');
  expect(c.expression).toBe('1e+20');
  expect(press('*2=', c).expression).toBe('2e+20');
});

test('history keeps the latest eight', () => {
  const c = new Calculator();
  for (let i = 1; i <= 10; i++) press(`${i}+0=`, c).press('clear');
  expect(c.history.map((h) => h.result)).toEqual(['10', '9', '8', '7', '6', '5', '4', '3']);
});

test.each([
  ['7', '7'],
  [',', '.'],
  ['x', '*'],
  ['C', 'clear'],
  ['Enter', '='],
  ['Backspace', 'back'],
  ['Delete', 'clear'],
  ['^', '^'],
  ['a', undefined],
  ['Shift', undefined],
])('the %s key means %s', (typed, key) => {
  expect(keyFor(typed)).toBe(key);
});
