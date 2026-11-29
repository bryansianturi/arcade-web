/** When each app was last played. Saved play time arrives with the Stats screen. */
import { isRecord, type Doc } from './storage';

export interface AppStats {
  seconds: number;
  sessions: number;
  /** ISO timestamp, or "" if never. */
  lastPlayed: string;
}

export type Stats = Record<string, AppStats>;

const count = (value: unknown) => (typeof value === 'number' && value >= 0 ? value : 0);

export const statsDoc: Doc<Stats> = {
  version: 1,
  fallback: () => ({}),
  parse(data) {
    if (!isRecord(data)) return undefined;
    return Object.fromEntries(
      Object.entries(data).map(([id, value]) => {
        const entry = isRecord(value) ? value : {};
        const lastPlayed = typeof entry.lastPlayed === 'string' ? entry.lastPlayed : '';
        return [id, { seconds: count(entry.seconds), sessions: count(entry.sessions), lastPlayed }];
      }),
    );
  },
};

export function startSession(stats: Stats, id: string, now: Date): Stats {
  const old = stats[id] ?? { seconds: 0, sessions: 0, lastPlayed: '' };
  const entry = { ...old, sessions: old.sessions + 1, lastPlayed: now.toISOString() };
  return { ...stats, [id]: entry };
}

/** App ids by last played, newest first. */
export function recent(stats: Stats, limit: number, known?: ReadonlySet<string>): string[] {
  return Object.entries(stats)
    .filter(([id, entry]) => entry.lastPlayed && (!known || known.has(id)))
    .sort(([, a], [, b]) => b.lastPlayed.localeCompare(a.lastPlayed))
    .slice(0, limit)
    .map(([id]) => id);
}

const dayNumber = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

/** "just now", "5 min ago", "yesterday", "3 days ago". */
export function formatAgo(iso: string, now: Date): string {
  if (!iso) return 'never';
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '—';
  const seconds = (now.getTime() - then.getTime()) / 1000;
  const days = dayNumber(now) - dayNumber(then);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400 && days === 0) return `${Math.floor(seconds / 3600)} h ago`;
  if (days <= 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return then.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}
