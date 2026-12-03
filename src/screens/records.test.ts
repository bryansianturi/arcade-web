// The rows of the High Scores, Stats and Achievements screens, from the build_rows tests in
// test_framework.py and test_stats.py.
import { expect, test } from 'vitest';
import type { Manifest } from '../framework/manifest';
import { achievementRows, scoreRows, statsSummary } from './records';

const app = (id: string, extra: Partial<Manifest> = {}): Manifest => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  description: 'd',
  category: 'game',
  accent: '#010203',
  ...extra,
});
const goal = (id: string, hidden?: boolean) => ({ id, name: id, description: `Do ${id}`, hidden });

const plain = app('plain');
const timed = app('timed', {
  scores: { order: 'lower', format: 'time', variants: ['easy', 'very_hard'] },
});
const points = app('points', { scores: { order: 'higher', format: 'points' } });
const prizes = app('prizes', { achievements: [goal('one'), goal('secret', true)] });

test('high score rows: only apps that keep scores, one cell per variant', () => {
  const rows = scoreRows([plain, timed, points], {
    timed: { very_hard: { score: 90, date: '2026-01-02' } },
  });
  expect(rows.map((r) => r.app.id)).toEqual(['timed', 'points']);
  expect(rows[0]!.cells).toEqual([
    { label: 'Easy', value: null, date: '' },
    { label: 'Very hard', value: '1:30', date: '2026-01-02' },
  ]);
  expect(rows[1]!.cells).toEqual([{ label: 'Best', value: null, date: '' }]);
});

test('achievement rows keep hidden ones secret until unlocked', () => {
  const locked = achievementRows([plain, prizes], {});
  expect(locked.rows.map((r) => r.app.id)).toEqual(['prizes']);
  expect([locked.done, locked.total]).toEqual([0, 2]);
  expect(locked.rows[0]!.items.map((i) => [i.name, i.description])).toEqual([
    ['one', 'Do one'],
    ['Hidden achievement', 'Keep playing to find out'],
  ]);
  const open = achievementRows([prizes], { 'prizes/secret': '2026-05-01T10:00:00Z', 'x/y': 'z' });
  expect([open.done, open.total]).toEqual([1, 2]);
  expect(open.rows[0]!.items[1]).toMatchObject({
    name: 'secret',
    description: 'Do secret',
    unlockedAt: '2026-05-01T10:00:00Z',
  });
});

test('stats: only apps opened, most played first, with totals', () => {
  const entry = (seconds: number, sessions: number) => ({
    seconds,
    sessions,
    lastPlayed: '2026-05-01T10:00:00Z',
  });
  const summary = statsSummary([plain, timed, points], {
    plain: entry(10, 1),
    points: entry(90, 2),
    removed_app: entry(999, 9),
  });
  expect(summary.rows.map((r) => r.app.id)).toEqual(['points', 'plain']);
  expect(summary.rows.map((r) => r.share)).toEqual([1, 10 / 90]);
  expect([summary.playTime, summary.sessions, summary.tried, summary.mostPlayed?.id]).toEqual([
    '1m',
    3,
    '2 of 3',
    'points',
  ]);
  expect(statsSummary([plain], {}).rows).toEqual([]);
});
