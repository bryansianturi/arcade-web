import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const pairs = new Map(
  [...css.matchAll(/--([\w-]+): light-dark\((#\w{6}), (#\w{6})\);/g)].map(
    ([, name = '', light = '', dark = '']) => [name, { light, dark }],
  ),
);

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function color(name: string, mode: 'light' | 'dark'): string {
  const pair = pairs.get(name);
  if (!pair) throw new Error(`No color token --${name}`);
  return pair[mode];
}

const SURFACES = ['bg', 'surface', 'surface-alt', 'surface-hover'];
const ON_SURFACES = [
  'text',
  'text-muted',
  'accent-text',
  'success-text',
  'warning-text',
  'danger-text',
];
const cases = [
  ...ON_SURFACES.flatMap((text) => SURFACES.map((surface) => [text, surface] as const)),
  ['text-on-accent', 'primary'] as const,
  ['text-on-danger', 'danger'] as const,
];

for (const mode of ['light', 'dark'] as const) {
  test.each(cases)(`${mode}: --%s on --%s reaches 4.5:1`, (text, surface) => {
    expect(contrast(color(text, mode), color(surface, mode))).toBeGreaterThanOrEqual(4.5);
  });
}
