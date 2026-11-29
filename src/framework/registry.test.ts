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

function files(folders: string[], name: string, value: unknown) {
  return Object.fromEntries(folders.map((f) => [`../apps/${f}/${name}`, value]));
}

function build(
  folders: Record<string, unknown>,
  { withoutApp = [] as string[], withoutCover = [] as string[] } = {},
) {
  const names = Object.keys(folders);
  const except = (skip: string[]) => names.filter((f) => !skip.includes(f));
  return buildRegistry(
    Object.fromEntries(names.map((f) => [`../apps/${f}/manifest.ts`, folders[f]])),
    files(except(withoutApp), 'App.svelte', component) as Record<string, typeof component>,
    files(except(withoutCover), 'Cover.svelte', 'art'),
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
  const found = build(
    { good: tool('good'), invalid: { id: 'Bad Id' }, empty: tool('empty'), bare: tool('bare') },
    { withoutApp: ['empty'], withoutCover: ['bare'] },
  );
  expect(found.listed.map((e) => e.manifest.id)).toEqual(['good']);
  expect(found.problems.join('\n')).toContain('invalid');
  expect(found.problems.join('\n')).toContain('empty: no App.svelte');
  expect(found.problems.join('\n')).toContain('bare: no Cover.svelte');
});

test('an unfinished app needs only its manifest and cover', () => {
  const found = build({ soon: { ...tool('soon'), unfinished: true } }, { withoutApp: ['soon'] });
  expect(found.problems).toEqual([]);
  expect(found.find('soon')?.load).toBeUndefined();
  expect(found.find('soon')?.cover).toBe('art');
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
    { '../apps/x/Cover.svelte': 'art' },
  );
  expect(loads).toBe(0);
  expect(await found.find('x')!.load!()).toBe('component');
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
    [{ unfinished: 'yes' }, "'unfinished' must be true or false"],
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
    expect(entry.cover).toBeTypeOf('function');
    if (!entry.manifest.unfinished) expect(await entry.load!()).toBeTypeOf('function');
  }
});

// Ported from test_apps_smoke.py::test_unlocked_achievements_are_declared.
test('every achievement a finished app declares can be unlocked, and no others', () => {
  const sources = import.meta.glob(['../apps/*/*.{ts,svelte}', '!../apps/*/*.test.ts'], {
    eager: true,
    query: '?raw',
    import: 'default',
  }) as Record<string, string>;
  for (const { manifest } of registry.listed) {
    if (manifest.unfinished) continue;
    const used = new Set(
      Object.entries(sources)
        .filter(([path]) => path.startsWith(`../apps/${manifest.id}/`))
        .flatMap(([, code]) => [...code.matchAll(/\bunlock\(\s*'(\w+)'/g)].map((m) => m[1]!)),
    );
    const declared = (manifest.achievements ?? []).map((a) => a.id);
    expect([...used].sort(), manifest.id).toEqual(declared.sort());
  }
});
