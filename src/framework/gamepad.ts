import type { Action, ActionEvent, InputMap } from './input';

/** The parts of the browser's Gamepad that are read ("standard" mapping). */
export interface PadSnapshot {
  index: number;
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

const BUTTONS: Record<number, Action> = {
  0: 'action', // A / Cross
  1: 'pause', // B / Circle: back
  8: 'pause', // Back / Select
  9: 'pause', // Start
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};
/** The left stick: axis, sign and the direction it means. */
const STICK = [
  [0, -1, 'left'],
  [0, 1, 'right'],
  [1, -1, 'up'],
  [1, 1, 'down'],
] as const;
const STICK_PRESS = 0.55;
const STICK_RELEASE = 0.35; // lower than the press point, so it doesn't flicker

/** Turns polled pad state into action presses and releases. */
export class GamepadReader {
  #active = new Map<string, Action>();

  constructor(private readonly map: InputMap) {}

  poll(pads: readonly (PadSnapshot | null)[]): ActionEvent[] {
    const now = new Map<string, Action>();
    for (const pad of pads) {
      if (!pad) continue;
      pad.buttons.forEach((button, i) => {
        const action = BUTTONS[i];
        if (action && button.pressed) now.set(`pad:${pad.index}:b${i}`, action);
      });
      for (const [axis, sign, action] of STICK) {
        const id = `pad:${pad.index}:${action}`;
        const needed = this.#active.has(id) ? STICK_RELEASE : STICK_PRESS;
        if ((pad.axes[axis] ?? 0) * sign >= needed) now.set(id, action);
      }
    }
    const events: ActionEvent[] = [];
    for (const id of this.#active.keys()) {
      if (!now.has(id)) events.push(...this.map.release(id));
    }
    for (const [id, action] of now) {
      if (!this.#active.has(id)) events.push(...this.map.press(action, id, 'gamepad', false));
    }
    this.#active = now;
    return events;
  }
}
