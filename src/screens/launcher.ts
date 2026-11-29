/** What the launcher shows: filtering and the shelf's sections. */
import type { Manifest } from '../framework/manifest';

export const TABS = [
  { value: 'all', label: 'All' },
  { value: 'game', label: 'Games' },
  { value: 'tool', label: 'Tools' },
] as const;
export type Tab = (typeof TABS)[number]['value'];

export interface Section {
  id: 'favorites' | 'recent' | 'all';
  /** No heading when it is the only section. */
  title: string | null;
  apps: Manifest[];
}

export function matches(app: Manifest, query: string, tab: Tab): boolean {
  if (tab !== 'all' && app.category !== tab) return false;
  const q = query.trim().toLowerCase();
  return !q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q);
}

export function buildSections(
  apps: readonly Manifest[],
  favorites: readonly string[],
  recentIds: readonly string[],
  tab: Tab,
  query: string,
): Section[] {
  const sections: Section[] = [];
  // The personal rows show only while browsing everything.
  if (tab === 'all' && !query.trim()) {
    const pick = (ids: readonly string[]) =>
      ids.flatMap((id) => apps.find((app) => app.id === id) ?? []);
    const favorite = pick(favorites);
    const played = pick(recentIds);
    if (favorite.length) sections.push({ id: 'favorites', title: 'Favorites', apps: favorite });
    if (played.length) sections.push({ id: 'recent', title: 'Recently played', apps: played });
  }
  sections.push({
    id: 'all',
    title: sections.length ? 'All apps' : null,
    apps: apps.filter((app) => matches(app, query, tab)),
  });
  return sections;
}
