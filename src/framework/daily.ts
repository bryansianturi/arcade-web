/**
 * Daily challenges: one date-seeded puzzle per app per day, the same for everyone on
 * that (local) date, with each day's best result and a streak.
 */
import { createRng, type Rng } from './rng';
import { isRecord, type Doc } from './storage';

/** Results older than this are pruned. */
export const KEEP_DAYS = 400;

/** Local date (YYYY-MM-DD) → that day's result. */
export type DailyResults = Record<string, number>;

export const dailyDoc: Doc<DailyResults> = {
  version: 1,
  fallback: () => ({}),
  parse: (data) =>
    isRecord(data)
      ? Object.fromEntries(
          Object.entries(data).filter(
            (e): e is [string, number] =>
              /^\d{4}-\d{2}-\d{2}$/.test(e[0]) && typeof e[1] === 'number',
          ),
        )
      : undefined,
};

/** FNV-1a over the app and date: stable everywhere. Changing it changes every puzzle. */
export function dailySeed(app: string, day: string): number {
  let hash = 0x811c9dc5;
  for (const char of `arcade-daily:${app}:${day}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  return hash >>> 0;
}

/** The date `days` after `day`. Calendar arithmetic, so no daylight saving surprises. */
function shift(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export interface Daily {
  readonly today: string;
  /** A fresh generator for the day (default: today). */
  rng(day?: string): Rng;
  result(day?: string): number | undefined;
  completed(day?: string): boolean;
  /**
   * Keep the day's better result; true if it improved. Pass the puzzle's own date, so
   * one finished after midnight still counts for its day.
   */
  record(value: number, order: 'higher' | 'lower', day?: string): boolean;
  /** Consecutive days completed, ending today (or yesterday, if today isn't done). */
  streak(): number;
}

export interface DailyHost {
  today(): string;
  read(): DailyResults;
  write(results: DailyResults): void;
}

export function createDaily(app: string, host: DailyHost): Daily {
  const result = (day = host.today()) => host.read()[day];
  return {
    get today() {
      return host.today();
    },
    rng: (day = host.today()) => createRng(dailySeed(app, day)),
    result,
    completed: (day) => result(day) !== undefined,
    record(value, order, day = host.today()) {
      const results = host.read();
      const old = results[day];
      if (old !== undefined && (order === 'higher' ? value <= old : value >= old)) return false;
      const cutoff = shift(host.today(), -KEEP_DAYS);
      host.write(
        Object.fromEntries(
          Object.entries({ ...results, [day]: value }).filter(([d]) => d >= cutoff),
        ),
      );
      return true;
    },
    streak() {
      const results = host.read();
      let day = host.today();
      if (results[day] === undefined) day = shift(day, -1);
      let count = 0;
      for (; results[day] !== undefined; day = shift(day, -1)) count += 1;
      return count;
    },
  };
}
