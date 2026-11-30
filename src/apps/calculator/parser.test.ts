// Ported from tests/test_calculator.py (parser and formatting).
import { Decimal } from 'decimal.js';
import { describe, expect, test } from 'vitest';
import { CalcError, evaluate, formatNumber } from './parser';

test.each([
  ['1+2*3', '7'],
  ['(1+2)*3', '9'],
  ['10-4-3', '3'], // left associative
  ['100/10/5', '2'],
  ['2^3^2', '512'], // right associative
  ['-2^2', '-4'], // unary minus binds looser than ^
  ['(-2)^2', '4'],
  ['2^-1', '0.5'],
  ['0.1+0.2', '0.3'], // decimal, not binary floating point
  ['1/3', '0.333333333333'],
  ['2/3', '0.666666666667'],
  ['--3', '3'],
  ['+5', '5'],
  ['3 - -2', '5'],
  ['2(3+4)', '14'], // implicit multiplication
  ['(1+1)(2+2)', '8'],
  ['(2)3', '6'],
  ['6×7', '42'],
  ['8÷2−1', '3'],
  ['.5+.5', '1'],
  ['3.', '3'],
  ['1e3+1', '1001'],
  ['1.5e-3*2', '0.003'],
  ['2^0.5', '1.41421356237'],
  ['10^20', '1e+20'],
  ['1/10^8', '1e-8'],
  ['0*-1', '0'], // never "-0"
])('%s = %s', (source, expected) => {
  expect(formatNumber(evaluate(source))).toBe(expected);
});

describe('errors', () => {
  test.each([
    ['1/0', 'divide by zero'],
    ['1/(2-2)', 'divide by zero'],
    ['0^-1', 'divide by zero'],
    ['', 'Empty'],
    ['1+', 'Incomplete'],
    ['(1+2', "Missing ')'"],
    ['1+2)', "Unmatched ')'"],
    ['()', "Unexpected ')'"],
    ['1..2', 'Invalid number'],
    ['2*/3', "Unexpected '/'"],
    ['abc', "Unexpected 'a'"],
    ["__import__('os')", "Unexpected '_'"],
    ['(-8)^0.5', 'Not a real number'],
    ['10^100000', 'too large'],
    ['1e', 'Invalid number'],
    // Not in the Python tests, but its decimal module behaves like this; decimal.js doesn't.
    ['0^0', 'Not a real number'],
    ['(10^10000)^10000', 'too large'],
  ])('%s: %s', (source, message) => {
    expect(() => evaluate(source)).toThrow(CalcError);
    expect(() => evaluate(source)).toThrow(message);
  });
});

test.each([
  ['123.4500', '123.45'],
  ['-0.0', '0'],
  ['123456789012345', '1.23456789012e+14'],
  ['0.00000001234', '1.234e-8'],
])('formatNumber(%s) is %s', (value, expected) => {
  expect(formatNumber(new Decimal(value))).toBe(expected);
});
