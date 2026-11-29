/**
 * Shared, remappable controls. Apps react to actions, never to specific keys; keyboard,
 * gamepad and touch all go through one InputMap, which also tracks what is held.
 * Keys are KeyboardEvent.code values (physical keys), so WASD works on any layout.
 */
import { isRecord, type Doc } from './storage';

export const ACTIONS = ['up', 'down', 'left', 'right', 'action', 'pause'] as const;
export type Action = (typeof ACTIONS)[number];
export type Bindings = Record<Action, string[]>;
export type Source = 'keyboard' | 'gamepad' | 'touch';

export interface ActionEvent {
  action: Action;
  pressed: boolean;
  /** A held key repeating; ignore it for one-off commands. */
  repeat: boolean;
  source: Source;
}

/** Each action can have this many keys. */
export const SLOTS = 2;

export const DEFAULT_KEYS: Readonly<Bindings> = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  action: ['Space', 'Enter'],
  pause: ['Escape'],
};

/** Keys that trigger an action without being remappable. */
const FIXED_KEYS: Record<string, Action> = { NumpadEnter: 'action' };

/**
 * These can't be bound: the browser and keyboard navigation need some, and modifiers
 * never trigger actions (a modified press is a shortcut).
 */
const RESERVED = new Set([
  'Tab',
  'F5',
  'F11',
  'F12',
  'MetaLeft',
  'MetaRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
]);

const NAMES: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
};

// shortcut: names the physical key as on a US layout; use navigator.keyboard once all browsers have it.
export function keyLabel(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

function copy(bindings: Readonly<Bindings>): Bindings {
  return Object.fromEntries(ACTIONS.map((a) => [a, [...bindings[a]]])) as Bindings;
}

export const bindingsDoc: Doc<Bindings> = {
  version: 1,
  fallback: () => copy(DEFAULT_KEYS),
  parse(data) {
    if (!isRecord(data)) return undefined;
    const bindings = copy(DEFAULT_KEYS);
    for (const action of ACTIONS) {
      const codes = data[action];
      if (!Array.isArray(codes)) continue;
      bindings[action] = codes
        .filter((c): c is string => typeof c === 'string' && /^[A-Z]\w*$/.test(c))
        .filter((c) => !RESERVED.has(c))
        .slice(0, SLOTS);
    }
    if (bindings.pause.length === 0) {
      // Never leave the pause menu unreachable.
      for (const action of ACTIONS) {
        bindings[action] = bindings[action].filter((c) => !DEFAULT_KEYS.pause.includes(c));
      }
      bindings.pause = [...DEFAULT_KEYS.pause];
    }
    return bindings;
  },
};

export interface KeyPress {
  code: string;
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export class InputMap {
  bindings: Bindings;
  #down = new Set<string>();
  /** What holds each action, by source id (`key:KeyA`, `pad:0:b12`, `touch:up`). */
  #held = new Map<string, { action: Action; source: Source }>();

  constructor(bindings: Readonly<Bindings> = DEFAULT_KEYS) {
    this.bindings = copy(bindings);
  }

  actionFor(code: string): Action | undefined {
    return ACTIONS.find((a) => this.bindings[a].includes(code)) ?? FIXED_KEYS[code];
  }

  /** With `textMode`, typing keys produce no actions (typing "w" is not "up"). */
  keyDown(press: KeyPress, textMode = false): ActionEvent[] {
    const repeat = this.#down.has(press.code);
    this.#down.add(press.code);
    const action = this.actionFor(press.code);
    // Ctrl, Cmd and Alt combinations are shortcuts, not controls.
    if (!action || press.ctrlKey || press.metaKey || press.altKey) return [];
    if (textMode && press.key.length === 1) return [];
    return this.press(action, `key:${press.code}`, 'keyboard', repeat);
  }

  keyUp(code: string): ActionEvent[] {
    this.#down.delete(code);
    return this.release(`key:${code}`);
  }

  press(action: Action, id: string, source: Source, repeat = this.#held.has(id)): ActionEvent[] {
    this.#held.set(id, { action, source });
    return [{ action, pressed: true, repeat, source }];
  }

  release(id: string): ActionEvent[] {
    const held = this.#held.get(id);
    if (!held) return [];
    this.#held.delete(id);
    return [{ ...held, pressed: false, repeat: false }];
  }

  /** Forget all held input (focus lost, pause); returns the release events. */
  releaseAll(): ActionEvent[] {
    const released = new Map([...this.#held.values()].map((h) => [h.action, h]));
    this.#held.clear();
    this.#down.clear();
    return [...released.values()].map((h) => ({ ...h, pressed: false, repeat: false }));
  }

  held(action: Action): boolean {
    return [...this.#held.values()].some((h) => h.action === action);
  }

  keys(action: Action): readonly string[] {
    return this.bindings[action];
  }

  /** The primary key's name, for hints. */
  label(action: Action): string {
    const code = this.bindings[action][0];
    return code ? keyLabel(code) : '—';
  }

  /** Bind `code` to a slot, taking it away from any other action. */
  bind(action: Action, slot: number, code: string): void {
    if (RESERVED.has(code)) throw new Error(`${keyLabel(code)} is reserved`);
    const next = copy(this.bindings);
    for (const a of ACTIONS) next[a] = next[a].filter((c) => c !== code);
    const slots = [...this.bindings[action]];
    slots[Math.min(slot, slots.length)] = code;
    next[action] = [...new Set(slots)].slice(0, SLOTS);
    this.#commit(next);
  }

  clear(action: Action, slot: number): void {
    const next = copy(this.bindings);
    next[action].splice(slot, 1);
    this.#commit(next);
  }

  reset(): void {
    this.bindings = copy(DEFAULT_KEYS);
    this.releaseAll();
  }

  #commit(bindings: Bindings): void {
    if (bindings.pause.length === 0) throw new Error('Pause needs at least one key');
    this.bindings = bindings;
    this.releaseAll();
  }
}

export interface ControlTarget {
  tag: string;
  type?: string;
  editable?: boolean;
}

/** Whether a focused control needs this key itself, so it must not become an action. */
export function usesKeyNatively(
  { tag, type = '', editable }: ControlTarget,
  code: string,
): boolean {
  const confirm = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
  const arrow = code.startsWith('Arrow');
  const sideways = code === 'ArrowLeft' || code === 'ArrowRight';
  const vertical = code === 'ArrowUp' || code === 'ArrowDown';
  if (editable || tag === 'TEXTAREA') return code !== 'Escape';
  if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return confirm;
  if (tag === 'SELECT') return confirm || arrow;
  if (tag !== 'INPUT') return false;
  if (type === 'range' || type === 'radio') return arrow || code === 'Space';
  if (type === 'checkbox') return code === 'Space';
  if (type === 'button' || type === 'submit' || type === 'reset') return confirm;
  // Text fields: everything except Esc and moving up or down.
  return code !== 'Escape' && (sideways || !vertical);
}
