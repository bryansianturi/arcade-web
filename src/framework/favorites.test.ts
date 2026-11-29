// Ported from tests/test_launcher.py::test_favorites_store.
import { expect, test } from 'vitest';
import { favoritesDoc, toggleFavorite } from './favorites';

test('favorites keep the order they were added in', () => {
  let ids = toggleFavorite(toggleFavorite([], 'a'), 'b');
  ids = toggleFavorite(ids, 'a');
  expect(ids).toEqual(['b']);
});

test('stored favorites are cleaned', () => {
  expect(favoritesDoc.parse(['x', 3, 'x'], 1)).toEqual(['x']);
  expect(favoritesDoc.parse({ apps: ['x'] }, 1)).toBeUndefined();
});
