// Ported from tests/test_storage.py. The score tests move with the scores module; atomic-write
// tests are dropped (localStorage writes are atomic); settings listeners are Svelte reactivity.
import { describe, expect, test, vi } from 'vitest';
import { settingsDoc } from './settings';
import { Store, type Backend, type Doc, type Problem } from './storage';

function fakeBackend(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    full: false,
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      if (this.full) throw new DOMException('full', 'QuotaExceededError');
      items.set(key, value);
    },
  };
}

const count: Doc<number> = {
  version: 2,
  fallback: () => 0,
  parse: (data, version) => {
    if (version === 1) return typeof data === 'string' ? Number(data) : undefined;
    return typeof data === 'number' ? data : undefined;
  },
};

function open(backend: Backend) {
  const problems: Problem[] = [];
  return {
    store: new Store(
      () => backend,
      (p) => problems.push(p),
    ),
    problems,
  };
}

test('documents persist across instances under the arcade-web: prefix', () => {
  const backend = fakeBackend();
  open(backend).store.write('apps/snake', count, 42);
  expect([...backend.items.keys()]).toEqual(['arcade-web:apps/snake']);
  expect(JSON.parse(backend.items.get('arcade-web:apps/snake')!)).toEqual({ v: 2, data: 42 });
  expect(open(backend).store.read('apps/snake', count)).toBe(42);
});

describe('missing and corrupt documents are treated as empty', () => {
  test.each([
    ['missing', undefined],
    ['not JSON', '{not json'],
    ['not an envelope', '[1, 2]'],
    ['no version', '{"data": 3}'],
    ['bad data', '{"v": 2, "data": "lots"}'],
  ])('%s', (_name, text) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backend = fakeBackend(text === undefined ? {} : { 'arcade-web:x': text });
    const { store } = open(backend);
    expect(store.read('x', count)).toBe(0);
    store.write('x', count, 3); // recovers by overwriting
    expect(store.read('x', count)).toBe(3);
  });
});

test('a parser that throws is treated as bad data', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { store } = open(fakeBackend({ 'arcade-web:x': '{"v": 2, "data": 1}' }));
  const broken: Doc<number> = {
    ...count,
    parse: () => {
      throw new Error('boom');
    },
  };
  expect(store.read('x', broken)).toBe(0);
});

test('older versions are migrated by the parser', () => {
  const { store } = open(fakeBackend({ 'arcade-web:x': '{"v": 1, "data": "7"}' }));
  expect(store.read('x', count)).toBe(7);
});

test('a document from a newer version is never overwritten', () => {
  const text = '{"v": 3, "data": {"new": true}}';
  const backend = fakeBackend({ 'arcade-web:x': text });
  const { store, problems } = open(backend);
  expect(store.read('x', count)).toBe(0);
  store.write('x', count, 5);
  expect(backend.items.get('arcade-web:x')).toBe(text);
  expect(store.read('x', count)).toBe(5); // kept for this visit
  expect(problems).toEqual(['newer']);
});

test('blocked storage keeps saves for this visit and reports it once', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const problems: Problem[] = [];
  const store = new Store(
    () => {
      throw new DOMException('denied', 'SecurityError');
    },
    (p) => problems.push(p),
  );
  expect(store.persistent).toBe(false);
  expect(store.read('x', count)).toBe(0);
  store.write('x', count, 4);
  store.write('x', count, 5);
  expect(store.read('x', count)).toBe(5);
  expect(problems).toEqual(['unavailable']);
});

test('full storage keeps the newest save and recovers when there is room again', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backend = fakeBackend();
  const { store, problems } = open(backend);
  store.write('x', count, 1);
  backend.full = true;
  store.write('x', count, 2);
  expect(store.read('x', count)).toBe(2);
  expect(problems).toEqual(['unavailable']);
  backend.full = false;
  store.write('x', count, 3);
  expect(open(backend).store.read('x', count)).toBe(3);
});

test('settings round trip and every invalid value falls back to its default', () => {
  const backend = fakeBackend();
  open(backend).store.write('settings', settingsDoc, { theme: 'light', animations: false });
  expect(open(backend).store.read('settings', settingsDoc)).toEqual({
    theme: 'light',
    animations: false,
  });
  backend.items.set('arcade-web:settings', '{"v": 1, "data": {"theme": "neon", "animations": 1}}');
  expect(open(backend).store.read('settings', settingsDoc)).toEqual(settingsDoc.fallback());
});
