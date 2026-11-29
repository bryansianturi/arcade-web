/** The contract between the framework and an app. */
import { createContext, type Component } from 'svelte';
import type { Action, ActionEvent } from './input';
import type { Manifest } from './manifest';
import type { Doc } from './storage';

export interface AppContext {
  readonly manifest: Manifest;
  /** True while the pause menu is open; stop timers and loops then. */
  readonly paused: boolean;
  pause(): void;
  /** Back to the launcher. */
  exit(): void;
  /**
   * Receive actions. Return true only for events the app used: an unused "pause"
   * opens the pause menu.
   */
  onAction(handler: (event: ActionEvent) => boolean): void;
  /** What "Restart" does. Without this the app is mounted afresh. */
  onRestart(handler: () => void): void;
  /** Whether an action is held down right now. */
  held(action: Action): boolean;
  /** The key to show in a hint. */
  keyLabel(action: Action): string;
  /** This app's own saved data. Save when it changes: a tab can close at any time. */
  load<T>(doc: Doc<T>): T;
  save<T>(doc: Doc<T>, data: T): void;
}

/** An app calls `useApp()` while it is created; the host provides the context. */
export const [useApp, provideApp] = createContext<AppContext>();

export type AppComponent = Component<Record<string, never>>;
