/** Favorite app ids, in the order they were added. */
import type { Doc } from './storage';

export const favoritesDoc: Doc<string[]> = {
  version: 1,
  fallback: () => [],
  parse: (data) =>
    Array.isArray(data)
      ? [...new Set(data.filter((id): id is string => typeof id === 'string'))]
      : undefined,
};

export function toggleFavorite(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
}
