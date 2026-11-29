/** The shared, app-wide state: storage, settings and input bindings. */
import { InputMap, bindingsDoc } from './input';
import { applySettings, settingsDoc, type Settings } from './settings';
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
