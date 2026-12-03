/** The shared, app-wide state: storage, settings, input bindings and records. */
import { MediaQuery } from 'svelte/reactivity';
import { achievementsDoc, unlock } from './achievements';
import { createDaily, dailyDoc } from './daily';
import { favoritesDoc, toggleFavorite } from './favorites';
import { InputMap, bindingsDoc } from './input';
import type { Manifest } from './manifest';
import { offerReplay, replaysDoc, type Replay } from './replay';
import { DEFAULT_VARIANT, localDate, recordScore, scoresDoc } from './scores';
import { applySettings, settingsDoc, type Settings } from './settings';
import { addTime, endSession, startSession, statsDoc } from './stats';
import { Store, type Problem } from './storage';
import { showToast } from './toasts.svelte';

let problem = $state<Problem | null>(null);

export const storageNotice = {
  get problem() {
    return problem;
  },
  dismiss() {
    problem = null;
  },
};

export const store = new Store(
  () => window.localStorage,
  (found) => (problem = found),
);

export const settings = $state(store.read('settings', settingsDoc));

export function updateSettings(change: Partial<Settings>): void {
  Object.assign(settings, change);
  store.write('settings', settingsDoc, { ...settings });
  applySettings(settings, document.documentElement);
}

export const input = new InputMap(store.read('input', bindingsDoc));
export const saveBindings = () => store.write('input', bindingsDoc, input.bindings);

let favoriteIds = $state.raw(store.read('favorites', favoritesDoc));

export const favorites = {
  get ids() {
    return favoriteIds;
  },
  toggle(id: string) {
    favoriteIds = toggleFavorite(favoriteIds, id);
    store.write('favorites', favoritesDoc, favoriteIds);
  },
};

export const readStats = () => store.read('stats', statsDoc);

export function recordPlay(id: string): void {
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a value, never stored
  store.write('stats', statsDoc, startSession(readStats(), id, new Date()));
}

const systemDark = new MediaQuery('(prefers-color-scheme: dark)');
const lessMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

export const display = {
  get dark() {
    return settings.theme === 'system' ? systemDark.current : settings.theme === 'dark';
  },
  get motion() {
    return settings.animations && !lessMotion.current;
  },
};

export function submitScore(manifest: Manifest, score: number, variant = DEFAULT_VARIANT) {
  const order = manifest.scores?.order ?? 'higher';
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a value, never stored
  const today = localDate(new Date());
  const scores = store.read('scores', scoresDoc);
  const next = recordScore(scores, manifest.id, score, variant, order, today);
  if (next) store.write('scores', scoresDoc, next);
  return next !== undefined;
}

export const bestScore = (app: string, variant = DEFAULT_VARIANT) =>
  store.read('scores', scoresDoc)[app]?.[variant]?.score;

export function unlockAchievement(manifest: Manifest, id: string): void {
  const unlocked = store.read('achievements', achievementsDoc);
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a value, never stored
  const found = unlock(unlocked, manifest, id, new Date());
  if (!found) return;
  store.write('achievements', achievementsDoc, found.unlocked);
  showToast(found.achievement.name, `Achievement unlocked, ${manifest.name}`);
}

export const bestReplay = (app: string, variant = DEFAULT_VARIANT) =>
  store.read(`replays/${app}`, replaysDoc)[variant];

export function keepReplay(manifest: Manifest, replay: Replay): void {
  const name = `replays/${manifest.id}`;
  const order = manifest.scores?.order ?? 'higher';
  const next = offerReplay(store.read(name, replaysDoc), replay, order);
  if (next) store.write(name, replaysDoc, next);
}

export const readScores = () => store.read('scores', scoresDoc);
export const readAchievements = () => store.read('achievements', achievementsDoc);

export function addPlayTime(id: string, seconds: number): void {
  store.write('stats', statsDoc, addTime(readStats(), id, seconds));
}

export function endPlay(id: string): void {
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a value, never stored
  store.write('stats', statsDoc, endSession(readStats(), id, new Date()));
}

export const dailyFor = (app: string) =>
  createDaily(app, {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a value, never stored
    today: () => localDate(new Date()),
    read: () => store.read(`daily/${app}`, dailyDoc),
    write: (results) => store.write(`daily/${app}`, dailyDoc, results),
  });

/** Delete every high score, and the best-run replays that show those scores. */
export function clearScores(apps: readonly string[]): void {
  store.write('scores', scoresDoc, {});
  for (const app of apps) {
    const name = `replays/${app}`;
    if (Object.keys(store.read(name, replaysDoc)).length) store.write(name, replaysDoc, {});
  }
}
