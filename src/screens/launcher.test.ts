// Ported from tests/test_launcher.py and test_framework.py::test_launcher_filtering.
import { expect, test } from 'vitest';
import type { Manifest } from '../framework/manifest';
import { buildSections, matches } from './launcher';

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

test('favorites and recent rows appear only when browsing', () => {
  const sections = (tab: 'all' | 'game' | 'tool', query = '') =>
    buildSections(apps, ['gamma', 'missing'], ['beta'], tab, query);
  expect(sections('all').map((s) => [s.title, ids(s.apps)])).toEqual([
    ['Favorites', ['gamma']],
    ['Recently played', ['beta']],
    ['All apps', ['alpha', 'beta', 'gamma']],
  ]);
  expect(sections('all', 'alp').map((s) => [s.title, ids(s.apps)])).toEqual([[null, ['alpha']]]);
  expect(sections('tool').map((s) => [s.title, ids(s.apps)])).toEqual([[null, ['gamma']]]);
});

test('with nothing favorited or played, the shelf has no headings', () => {
  expect(buildSections(apps, [], [], 'all', '').map((s) => s.title)).toEqual([null]);
});
