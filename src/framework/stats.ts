/** Usage per app: sessions, play time (not while paused or hidden) and last played. */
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

const update = (stats: Stats, id: string, change: (old: AppStats) => Partial<AppStats>) => {
  const old = stats[id] ?? { seconds: 0, sessions: 0, lastPlayed: '' };
  return { ...stats, [id]: { ...old, ...change(old) } };
};

export function startSession(stats: Stats, id: string, now: Date): Stats {
  return update(stats, id, (old) => ({
    sessions: old.sessions + 1,
    lastPlayed: now.toISOString(),
  }));
}

export function addTime(stats: Stats, id: string, seconds: number): Stats {
  if (seconds <= 0) return stats;
  return update(stats, id, (old) => ({ seconds: old.seconds + seconds }));
}

export function endSession(stats: Stats, id: string, now: Date): Stats {
  return stats[id] ? update(stats, id, () => ({ lastPlayed: now.toISOString() })) : stats;
}

export function totals(stats: Stats): { seconds: number; sessions: number } {
  return Object.values(stats).reduce(
    (sum, s) => ({ seconds: sum.seconds + s.seconds, sessions: sum.sessions + s.sessions }),
    { seconds: 0, sessions: 0 },
  );
}

/** The app with the most play time (ties: most sessions). */
export function mostPlayed(stats: Stats, known?: ReadonlySet<string>): string | undefined {
  return Object.entries(stats)
    .filter(([id, s]) => s.sessions && (!known || known.has(id)))
    .sort(([, a], [, b]) => b.seconds - a.seconds || b.sessions - a.sessions)[0]?.[0];
}

/** 42 → "42s", 754 → "12m", 5400 → "1h 30m". */
export function formatDuration(seconds: number): string {
  const total = Math.floor(seconds);
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`;
}

/** Play time is saved this often, so a closed tab loses little. */
export const SAVE_EVERY = 30;
/** A longer gap between ticks means the computer slept; only this much counts. */
const MAX_GAP = 5;

/** Measures time while active. Call `tick` about once a second. */
export function createPlayTimer(now: () => number, add: (seconds: number) => void) {
  let since: number | undefined;
  let pending = 0;
  const settle = () => {
    if (since === undefined) return;
    const at = now();
    pending += Math.min((at - since) / 1000, MAX_GAP);
    since = at;
  };
  const save = () => {
    if (pending > 0) add(pending);
    pending = 0;
  };
  return {
    tick() {
      settle();
      if (pending >= SAVE_EVERY) save();
    },
    setActive(active: boolean) {
      settle();
      if (active) since ??= now();
      else {
        since = undefined;
        save();
      }
    },
  };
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
