import { isRecord, type Doc } from './storage';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  theme: Theme;
  animations: boolean;
}

export const settingsDoc: Doc<Settings> = {
  version: 1,
  fallback: () => ({ theme: 'system', animations: true }),
  // Every invalid field falls back to its own default.
  parse(data) {
    if (!isRecord(data)) return undefined;
    const base = this.fallback();
    return {
      theme: THEMES.find((theme) => theme === data.theme) ?? base.theme,
      animations: typeof data.animations === 'boolean' ? data.animations : base.animations,
    };
  },
};

export function applySettings(settings: Settings, root: HTMLElement): void {
  if (settings.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = settings.theme;
  if (settings.animations) delete root.dataset.motion;
  else root.dataset.motion = 'off';
}
