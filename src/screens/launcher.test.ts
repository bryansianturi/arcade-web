// Ported from tests/test_launcher.py and test_framework.py::test_launcher_filtering.
import { expect, test } from 'vitest';
import type { Manifest } from '../framework/manifest';
import { arrange, matches } from './launcher';

const app = (id: string, category: 'game' | 'tool' = 'game'): Manifest => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  description: `All about ${id}`,
  category,
  accent: '#010203',
});
const apps = [app('alpha'), app('beta'), app('gamma', 'tool')];
const ids = (list: Manifest[]) => list.map((a) => a.id);

test('search and category filtering', () => {
  expect(matches(apps[0]!, '', 'all')).toBe(true);
  expect(matches(apps[0]!, ' ALPH ', 'game')).toBe(true);
  expect(matches(apps[0]!, 'about al', 'all')).toBe(true);
  expect(matches(apps[0]!, '', 'tool')).toBe(false);
  expect(matches(apps[0]!, 'snake', 'all')).toBe(false);
});

// The Python version had separate Favorites and Recently played rows. Here each app
// appears once: the last played one is featured, and favorites lead the shelf.
const view = (...args: Parameters<typeof arrange>) => {
  const { featured, shelf, pinned } = arrange(...args);
  return [featured?.id, ids(shelf), pinned];
};

test('the last played app is featured, and favorites lead the shelf', () => {
  expect(view(apps, ['gamma', 'missing'], ['beta', 'alpha'], 'all', '')).toEqual([
    'beta',
    ['gamma', 'alpha'],
    1,
  ]);
});

test('no app appears twice, and the divider counts only favorites left on the shelf', () => {
  expect(view(apps, ['beta', 'alpha'], ['beta'], 'all', '')).toEqual([
    'beta',
    ['alpha', 'gamma'],
    1,
  ]);
});

test('with nothing favorited or played, the shelf is simply every app', () => {
  expect(view(apps, [], [], 'all', '')).toEqual([undefined, ['alpha', 'beta', 'gamma'], 0]);
});

test('searching and category tabs show plain results', () => {
  expect(view(apps, ['gamma'], ['beta'], 'all', 'alp')).toEqual([undefined, ['alpha'], 0]);
  expect(view(apps, ['gamma'], ['beta'], 'tool', '')).toEqual([undefined, ['gamma'], 0]);
});
