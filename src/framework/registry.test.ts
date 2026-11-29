// Ported from tests/test_registry.py and tests/test_manifest.py. TypeScript now catches wrong
// types and unknown keys, and apps are checked at build time instead of skipped at run time.
import { describe, expect, test } from 'vitest';
import { registry } from './apps';
import { validateManifest } from './manifest';
import { buildRegistry } from './registry';

const tool = (id: string, name = id) => ({
  id,
  name,
  description: 'd',
  category: 'tool',
  accent: '#010203',
});
const component = () => Promise.resolve({});

function build(folders: Record<string, unknown>, without: string[] = []) {
  return buildRegistry(
    Object.fromEntries(Object.entries(folders).map(([f, m]) => [`../apps/${f}/manifest.ts`, m])),
    Object.fromEntries(
      Object.keys(folders)
        .filter((f) => !without.includes(f))
        .map((f) => [`../apps/${f}/App.svelte`, component]),
    ),
  );
}

test('apps are sorted by name, and underscore folders are not listed', () => {
  const found = build({
    beta: tool('beta', 'Beta'),
    a: tool('a', 'Alpha'),
    _hidden: tool('hidden', 'Hidden'),
  });
  expect(found.problems).toEqual([]);
  expect(found.listed.map((e) => e.manifest.name)).toEqual(['Alpha', 'Beta']);
  expect(found.find('hidden')?.hidden).toBe(true);
  expect(found.find('nope')).toBeUndefined();
});

test('bad apps are reported, not thrown, and the rest still load', () => {
  const found = build({ good: tool('good'), invalid: { id: 'Bad Id' }, empty: tool('empty') }, [
    'empty',
  ]);
  expect(found.listed.map((e) => e.manifest.id)).toEqual(['good']);
  expect(found.problems.join('\n')).toContain('invalid');
  expect(found.problems.join('\n')).toContain('empty: no App.svelte');
});

test('duplicate ids are rejected', () => {
  const found = build({ ok: tool('ok'), _ok: tool('ok') });
  expect(found.problems.join()).toContain('used twice');
});

test('loading goes through the lazy importer', async () => {
  let loads = 0;
  const found = buildRegistry(
    { '../apps/x/manifest.ts': tool('x') },
    { '../apps/x/App.svelte': () => Promise.resolve(((loads += 1), 'component')) },
  );
  expect(loads).toBe(0);
  expect(await found.find('x')!.load()).toBe('component');
});

describe('manifest validation', () => {
  const goal = (id: string) => ({ id, name: id, description: 'd' });
  const valid = {
    ...tool('demo'),
    category: 'game',
    scores: { order: 'lower', format: 'time', variants: ['easy', 'hard'] },
    achievements: [goal('first'), { ...goal('secret'), hidden: true }],
  };

  test('a full manifest is valid, and scores and achievements are optional', () => {
    expect(validateManifest(valid, 'demo')).toEqual([]);
    expect(validateManifest(tool('demo'), 'demo')).toEqual([]);
  });

  test.each([
    [{ id: 'Has Space' }, "'id' may only contain"],
    [{ id: 'other' }, 'does not match the folder'],
    [{ name: '' }, "'name' must be a non-empty string"],
    [{ category: 'toy' }, "'category' must be"],
    [{ accent: 'green' }, "'accent' must be a hex color"],
    [{ scores: { order: 'up', format: 'time' } }, "'scores.order' must be"],
    [{ scores: { order: 'lower', format: 'seconds' } }, "'scores.format' must be"],
    [{ scores: { order: 'lower', format: 'ms', variants: ['a', 'a'] } }, 'duplicates'],
    [{ scores: { order: 'lower', format: 'ms', variants: 'easy' } }, 'must be a list'],
    [{ achievements: [goal('x'), goal('x')] }, 'duplicate achievement id'],
    [{ achievements: [goal('x'), { id: 'y', name: 'Y' }] }, 'achievements[1].description'],
    [{ achievements: [goal('x')] }, '2 to 4 achievements'],
  ])('%o', (change, expected) => {
    expect(validateManifest({ ...valid, ...change }, 'demo').join('\n')).toContain(expected);
  });

  test('all problems are collected', () => {
    expect(validateManifest({}, 'x').length).toBeGreaterThanOrEqual(5);
  });
});

test('every bundled app is valid and loads', async () => {
  expect(registry.problems).toEqual([]);
  const template = registry.find('template');
  expect(template?.hidden).toBe(true);
  for (const entry of [...registry.listed, template!]) {
    expect(await entry.load()).toBeTypeOf('function');
  }
});
