// Ported from tests/test_achievements.py. The toast is checked in the browser tests.
import { expect, test } from 'vitest';
import { achievementsDoc, unlock } from './achievements';

const manifest = (id: string) => ({
  id,
  achievements: [
    { id: 'first', name: 'First', description: 'Do it once.' },
    { id: 'secret', name: 'Secret', description: 'Hidden thing.', hidden: true },
  ],
});
const now = new Date('2026-11-30T10:00:00Z');

test('an unlock is recorded once', () => {
  const found = unlock({}, manifest('demo'), 'first', now)!;
  expect(found.achievement.name).toBe('First');
  expect(found.unlocked).toEqual({ 'demo/first': '2026-11-30T10:00:00.000Z' });
  expect(unlock(found.unlocked, manifest('demo'), 'first', now)).toBeUndefined();
});

test('unknown ids are ignored', () => {
  expect(unlock({}, manifest('demo'), 'nope', now)).toBeUndefined();
  expect(unlock({}, { id: 'bare' }, 'first', now)).toBeUndefined();
});

test('ids are namespaced per app', () => {
  const a = unlock({}, manifest('a'), 'first', now)!.unlocked;
  expect(unlock(a, manifest('b'), 'first', now)).toBeDefined();
});

test('corrupt entries are dropped', () => {
  expect(achievementsDoc.parse({ 'a/first': 3, 'ok/x': 'then' }, 1)).toEqual({ 'ok/x': 'then' });
});
