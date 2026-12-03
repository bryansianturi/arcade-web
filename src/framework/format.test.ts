// Ported from tests/test_framework.py::test_format_score.
import { expect, test } from 'vitest';
import { formatScore } from './format';

test.each([
  [1234, 'points', '1,234'],
  [65, 'time', '1:05'],
  [3725.4, 'time', '1:02:05'],
  [231.4, 'ms', '231 ms'],
] as const)('%d as %s is %s', (value, format, text) => {
  expect(formatScore(value, format)).toBe(text);
});
