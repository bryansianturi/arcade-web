// Ported from tests/test_input.py. Keys are KeyboardEvent.code values; gamepads use the web
// "standard" mapping (the D-pad is buttons 12-15, not a hat).
import { describe, expect, test } from 'vitest';
import { GamepadReader, type PadSnapshot } from './gamepad';
import {
  ACTIONS,
  DEFAULT_KEYS,
  InputMap,
  bindingsDoc,
  keyLabel,
  usesKeyNatively,
  type ActionEvent,
} from './input';

function down(map: InputMap, code: string, extra: object = {}, textMode = false) {
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  return map.keyDown({ code, key: code === 'Space' ? ' ' : key, ...extra }, textMode);
}
const brief = (events: ActionEvent[]) => events.map((e) => [e.pressed, e.action]);

test('bound keys produce actions', () => {
  const map = new InputMap();
  expect(down(map, 'KeyA')).toEqual([
    { action: 'left', pressed: true, repeat: false, source: 'keyboard' },
  ]);
  expect(down(map, 'KeyX')).toEqual([]);
  expect(down(map, 'NumpadEnter')[0]?.action).toBe('action'); // fixed alias
});

test('held state and release', () => {
  const map = new InputMap();
  down(map, 'ArrowLeft');
  down(map, 'KeyA');
  expect(map.held('left')).toBe(true);
  expect(brief(map.keyUp('ArrowLeft'))).toEqual([[false, 'left']]);
  expect(map.held('left')).toBe(true); // still held by A
  map.keyUp('KeyA');
  expect(map.held('left')).toBe(false);
});

test('key repeat is flagged', () => {
  const map = new InputMap();
  expect(down(map, 'ArrowRight')[0]?.repeat).toBe(false);
  expect(down(map, 'ArrowRight')[0]?.repeat).toBe(true);
});

test('text mode suppresses printable keys only', () => {
  const map = new InputMap();
  expect(down(map, 'KeyW', {}, true)).toEqual([]);
  expect(down(map, 'Space', {}, true)).toEqual([]);
  expect(down(map, 'ArrowUp', {}, true)[0]?.action).toBe('up');
  expect(down(map, 'Enter', {}, true)[0]?.action).toBe('action');
  expect(down(map, 'Escape', {}, true)[0]?.action).toBe('pause');
});

test('modified keys are shortcuts, not actions', () => {
  const map = new InputMap();
  expect(down(map, 'KeyD', { ctrlKey: true })).toEqual([]);
  expect(down(map, 'KeyS', { metaKey: true })).toEqual([]);
  expect(down(map, 'KeyW', { altKey: true })).toEqual([]);
  expect(down(map, 'KeyA', { shiftKey: true })[0]?.action).toBe('left');
});

test('releasing everything reports each held action once', () => {
  const map = new InputMap();
  down(map, 'ArrowUp');
  down(map, 'KeyW');
  expect(brief(map.releaseAll())).toEqual([[false, 'up']]);
  expect(map.held('up')).toBe(false);
});

test('rebinding moves keys between actions', () => {
  const map = new InputMap();
  map.bind('action', 1, 'KeyA'); // A was "left"
  expect(map.keys('action')).toEqual(['Space', 'KeyA']);
  expect(map.keys('left')).toEqual(['ArrowLeft']);
  expect(down(map, 'KeyA')[0]?.action).toBe('action');
  map.bind('left', 1, 'KeyJ'); // fills the free slot
  expect(map.keys('left')).toEqual(['ArrowLeft', 'KeyJ']);
  map.clear('left', 0);
  expect(map.keys('left')).toEqual(['KeyJ']);
  expect(() => map.bind('up', 0, 'F12')).toThrow('reserved');
  expect(() => map.bind('up', 0, 'Tab')).toThrow('reserved');
  // Modifiers could never trigger anything: modified presses are shortcuts.
  expect(() => map.bind('up', 0, 'ControlLeft')).toThrow('reserved');
  expect(() => map.bind('up', 0, 'AltRight')).toThrow('reserved');
  expect(() => map.clear('pause', 0)).toThrow('Pause needs');
  expect(() => map.bind('up', 0, 'Escape')).toThrow('Pause needs');
  expect(map.keys('pause')).toEqual(['Escape']);
  map.reset();
  expect(map.bindings).toEqual(DEFAULT_KEYS);
});

test('bindings round trip through the stored form and drop bad entries', () => {
  const map = new InputMap();
  map.bind('pause', 1, 'KeyQ');
  const stored: unknown = JSON.parse(JSON.stringify(map.bindings));
  expect(bindingsDoc.parse(stored, 1)).toEqual(map.bindings);
  const odd = bindingsDoc.parse({ up: [3, 'KeyI'], down: 'oops', left: ['F12'], pause: [] }, 1)!;
  expect(odd.up).toEqual(['KeyI']);
  expect(odd.down).toEqual(DEFAULT_KEYS.down);
  expect(odd.left).toEqual([]);
  expect(odd.pause).toEqual(DEFAULT_KEYS.pause); // never left without a pause key
});

test('labels', () => {
  const map = new InputMap();
  expect(map.label('action')).toBe('Space');
  expect(map.label('pause')).toBe('Esc');
  expect(map.label('left')).toBe('←');
  expect(keyLabel('KeyQ')).toBe('Q');
  expect(keyLabel('Digit4')).toBe('4');
  map.clear('up', 1);
  map.clear('up', 0);
  expect(map.label('up')).toBe('—');
});

test('touch holds and releases an action like a key', () => {
  const map = new InputMap();
  expect(map.press('up', 'touch:up', 'touch')[0]?.source).toBe('touch');
  down(map, 'ArrowUp');
  map.release('touch:up');
  expect(map.held('up')).toBe(true);
  map.keyUp('ArrowUp');
  expect(map.held('up')).toBe(false);
});

describe('controls keep the keys they use themselves', () => {
  test.each([
    [{ tag: 'BUTTON' }, 'Space', true],
    [{ tag: 'BUTTON' }, 'Enter', true],
    [{ tag: 'BUTTON' }, 'ArrowUp', false],
    [{ tag: 'A' }, 'Enter', true],
    [{ tag: 'INPUT', type: 'range' }, 'ArrowLeft', true],
    [{ tag: 'INPUT', type: 'radio' }, 'ArrowDown', true],
    [{ tag: 'INPUT', type: 'checkbox' }, 'Space', true],
    [{ tag: 'INPUT', type: 'text' }, 'ArrowLeft', true],
    [{ tag: 'INPUT', type: 'text' }, 'KeyW', true],
    [{ tag: 'INPUT', type: 'text' }, 'ArrowUp', false],
    [{ tag: 'INPUT', type: 'text' }, 'Escape', false],
    [{ tag: 'TEXTAREA' }, 'ArrowUp', true],
    [{ tag: 'DIV', editable: true }, 'KeyA', true],
    [{ tag: 'SELECT' }, 'ArrowDown', true],
    [{ tag: 'CANVAS' }, 'Space', false],
  ])('%o %s', (target, code, expected) => {
    expect(usesKeyNatively(target, code)).toBe(expected);
  });
});

// ------------------------------------------------------------------------------ gamepad
function pad(buttons: number[] = [], axes: number[] = [0, 0], index = 0): PadSnapshot {
  return {
    index,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) })),
  };
}

function reader() {
  const map = new InputMap();
  const gamepads = new GamepadReader(map);
  return { map, poll: (...pads: (PadSnapshot | null)[]) => brief(gamepads.poll(pads)) };
}

test('gamepad buttons', () => {
  const { map, poll } = reader();
  expect(poll(pad([0]))).toEqual([[true, 'action']]);
  expect(poll(pad([0]))).toEqual([]); // no repeat while held
  expect(map.held('action')).toBe(true);
  expect(poll(pad())).toEqual([[false, 'action']]);
  expect(poll(pad([9]))).toEqual([[true, 'pause']]);
  expect(poll(pad([3]))).toEqual([[false, 'pause']]); // button 3 is unmapped
});

test('gamepad d-pad', () => {
  const { map, poll } = reader();
  expect(poll(pad([12]))).toEqual([[true, 'up']]);
  expect(poll(pad([12, 15]))).toEqual([[true, 'right']]);
  expect(poll(pad([13, 15]))).toEqual([
    [false, 'up'],
    [true, 'down'],
  ]);
  poll(pad());
  expect(ACTIONS.some((a) => map.held(a))).toBe(false);
});

test('gamepad stick has a dead zone and hysteresis', () => {
  const { poll } = reader();
  expect(poll(pad([], [0.3, 0]))).toEqual([]);
  expect(poll(pad([], [0.8, 0]))).toEqual([[true, 'right']]);
  expect(poll(pad([], [0.45, 0]))).toEqual([]); // still held
  expect(poll(pad([], [0.1, 0]))).toEqual([[false, 'right']]);
  expect(poll(pad([], [0, -0.9]))).toEqual([[true, 'up']]);
  expect(poll(pad([], [0, 0.9]))).toEqual([
    [false, 'up'],
    [true, 'down'],
  ]);
  expect(poll(pad([], [0, 0, 0, 1]))).toEqual([[false, 'down']]); // right stick ignored
});

test('removing a gamepad releases what it held', () => {
  const { map, poll } = reader();
  poll(pad([0, 12], [-1, 0]));
  expect(poll(null).sort()).toEqual(
    [
      [false, 'action'],
      [false, 'left'],
      [false, 'up'],
    ].sort(),
  );
  expect(ACTIONS.some((a) => map.held(a))).toBe(false);
});
