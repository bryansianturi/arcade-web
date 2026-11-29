/** The shared, app-wide state: storage, settings and input bindings. */
import { favoritesDoc, toggleFavorite } from './favorites';
import { InputMap, bindingsDoc } from './input';
import { applySettings, settingsDoc, type Settings } from './settings';
import { startSession, statsDoc } from './stats';
import { Store, type Problem } from './storage';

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
