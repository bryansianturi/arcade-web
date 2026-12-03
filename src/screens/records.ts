/** The rows of the High Scores, Achievements and Stats screens. */
import type { Unlocked } from '../framework/achievements';
import { formatScore } from '../framework/format';
import type { Manifest } from '../framework/manifest';
import { DEFAULT_VARIANT, type Scores } from '../framework/scores';
import { formatDuration, mostPlayed, totals, type AppStats, type Stats } from '../framework/stats';

export interface ScoreCell {
  label: string;
  /** Null if never scored. */
  value: string | null;
  date: string;
}

const title = (variant: string) =>
  variant === DEFAULT_VARIANT
    ? 'Best'
    : variant[0]!.toUpperCase() + variant.slice(1).replace(/_/g, ' ');

/** One row per app that keeps scores, one cell per variant. */
export function scoreRows(apps: readonly Manifest[], scores: Scores) {
  return apps.flatMap((app) => {
    const rules = app.scores;
    if (!rules) return [];
    const variants = rules.variants?.length ? rules.variants : [DEFAULT_VARIANT];
    const cells: ScoreCell[] = variants.map((variant) => {
      const entry = scores[app.id]?.[variant];
      return {
        label: title(variant),
        value: entry ? formatScore(entry.score, rules.format) : null,
        date: entry?.date ?? '',
      };
    });
    return [{ app, cells }];
  });
}

export function achievementRows(apps: readonly Manifest[], unlocked: Unlocked) {
  const rows = apps.flatMap((app) => {
    if (!app.achievements?.length) return [];
    const items = app.achievements.map((goal) => {
      const unlockedAt = unlocked[`${app.id}/${goal.id}`];
      const secret = goal.hidden && !unlockedAt;
      return {
        id: goal.id,
        name: secret ? 'Hidden achievement' : goal.name,
        description: secret ? 'Keep playing to find out' : goal.description,
        unlockedAt,
      };
    });
    return [{ app, items, done: items.filter((i) => i.unlockedAt).length }];
  });
  return {
    rows,
    done: rows.reduce((n, row) => n + row.done, 0),
    total: rows.reduce((n, row) => n + row.items.length, 0),
  };
}

/** Apps that have been opened, most played first, with the totals. */
export function statsSummary(apps: readonly Manifest[], stats: Stats) {
  const known: Stats = Object.fromEntries(
    apps.flatMap((app) => (stats[app.id]?.sessions ? [[app.id, stats[app.id]!]] : [])),
  );
  const played: { app: Manifest; stats: AppStats }[] = apps
    .flatMap((app) => (known[app.id] ? [{ app, stats: known[app.id]! }] : []))
    .sort((a, b) => b.stats.seconds - a.stats.seconds || b.stats.sessions - a.stats.sessions);
  // Bars are relative to the most played app.
  const longest = Math.max(played[0]?.stats.seconds ?? 0, 1);
  const { seconds, sessions } = totals(known);
  const top = mostPlayed(known);
  return {
    rows: played.map((row) => ({ ...row, share: row.stats.seconds / longest })),
    playTime: formatDuration(seconds),
    sessions,
    tried: `${played.length} of ${apps.length}`,
    mostPlayed: apps.find((app) => app.id === top),
  };
}
