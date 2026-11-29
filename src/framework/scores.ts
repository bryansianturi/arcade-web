/** The best score per app and variant. */
import { isRecord, type Doc } from './storage';

export interface ScoreEntry {
  score: number;
  /** Local date, YYYY-MM-DD. */
  date: string;
}

export type Scores = Record<string, Record<string, ScoreEntry>>;

export const DEFAULT_VARIANT = 'default';

export const localDate = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');

export const scoresDoc: Doc<Scores> = {
  version: 1,
  fallback: () => ({}),
  parse(data) {
    if (!isRecord(data)) return undefined;
    const scores: Scores = {};
    for (const [app, variants] of Object.entries(data)) {
      if (!isRecord(variants)) continue;
      scores[app] = {};
      for (const [variant, entry] of Object.entries(variants)) {
        if (!isRecord(entry) || typeof entry.score !== 'number') continue;
        scores[app][variant] = { score: entry.score, date: String(entry.date ?? '') };
      }
    }
    return scores;
  },
};

/** The scores with `score` stored, or undefined if it doesn't beat the best. */
export function recordScore(
  scores: Scores,
  app: string,
  score: number,
  variant: string,
  order: 'higher' | 'lower',
  date: string,
): Scores | undefined {
  const best = scores[app]?.[variant]?.score;
  if (best !== undefined && (order === 'higher' ? score <= best : score >= best)) return undefined;
  return { ...scores, [app]: { ...scores[app], [variant]: { score, date } } };
}
