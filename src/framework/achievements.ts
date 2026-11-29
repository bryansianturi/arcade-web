/** Unlocked achievements, stored as "app/achievement" → when. */
import type { Achievement, Manifest } from './manifest';
import { isRecord, type Doc } from './storage';

export type Unlocked = Record<string, string>;

export const achievementsDoc: Doc<Unlocked> = {
  version: 1,
  fallback: () => ({}),
  parse: (data) =>
    isRecord(data)
      ? Object.fromEntries(
          Object.entries(data).filter((e): e is [string, string] => typeof e[1] === 'string'),
        )
      : undefined,
};

/** The new state and what was unlocked; undefined for a repeat or an unknown id. */
export function unlock(
  unlocked: Unlocked,
  manifest: Pick<Manifest, 'id' | 'achievements'>,
  id: string,
  now: Date,
): { unlocked: Unlocked; achievement: Achievement } | undefined {
  const achievement = manifest.achievements?.find((a) => a.id === id);
  const key = `${manifest.id}/${id}`;
  if (!achievement) console.warn(`Unknown achievement ${key}`);
  if (!achievement || unlocked[key]) return undefined;
  return { unlocked: { ...unlocked, [key]: now.toISOString() }, achievement };
}
