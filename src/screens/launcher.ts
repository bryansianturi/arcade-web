/** What the launcher shows: filtering, the featured app and the shelf's order. */
import type { Manifest } from '../framework/manifest';

export const TABS = [
  { value: 'all', label: 'All' },
  { value: 'game', label: 'Games' },
  { value: 'tool', label: 'Tools' },
] as const;
export type Tab = (typeof TABS)[number]['value'];

export function matches(app: Manifest, query: string, tab: Tab): boolean {
  if (tab !== 'all' && app.category !== tab) return false;
  const q = query.trim().toLowerCase();
  return !q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q);
}

export interface Arrangement {
  /** The last played app, taken off the shelf into the console. */
  featured?: Manifest;
  shelf: Manifest[];
  /** How many apps at the front of the shelf are favorites. */
  pinned: number;
}

/** Every app appears exactly once. Searching and tabs show plain results. */
export function arrange(
  apps: readonly Manifest[],
  favorites: readonly string[],
  recentIds: readonly string[],
  tab: Tab,
  query: string,
): Arrangement {
  const found = apps.filter((app) => matches(app, query, tab));
  if (tab !== 'all' || query.trim()) return { shelf: found, pinned: 0 };
  const pick = (ids: readonly string[], from: Manifest[]) =>
    ids.flatMap((id) => from.find((app) => app.id === id) ?? []);
  const featured = pick(recentIds, found)[0];
  const rest = found.filter((app) => app !== featured);
  const front = pick(favorites, rest);
  const shelf = [...front, ...rest.filter((app) => !front.includes(app))];
  return { featured, shelf, pinned: front.length };
}
