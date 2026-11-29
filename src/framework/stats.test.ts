// Ported from tests/test_stats.py: what the launcher's "Recently played" needs. Play time,
// "most played" and the Stats screen tests move over with the Stats screen.
import { expect, test } from 'vitest';
import { formatAgo, recent, startSession, statsDoc } from './stats';

test('sessions are counted and ordered by last played', () => {
  let stats = startSession({}, 'snake', new Date('2026-05-01T12:00:00'));
  stats = startSession(stats, '2048', new Date('2026-05-01T12:05:00'));
  stats = startSession(stats, 'snake', new Date('2026-05-01T11:00:00'));
  expect(stats.snake?.sessions).toBe(2);
  expect(recent(stats, 5)).toEqual(['2048', 'snake']);
  expect(recent(stats, 1)).toEqual(['2048']);
  expect(recent(stats, 5, new Set(['snake']))).toEqual(['snake']);
});

test('corrupt entries are ignored', () => {
  const stats = statsDoc.parse({ a: 'x', b: { seconds: -4, sessions: '2' } }, 1)!;
  expect(stats.a).toEqual({ seconds: 0, sessions: 0, lastPlayed: '' });
  expect(stats.b).toEqual({ seconds: 0, sessions: 0, lastPlayed: '' });
  expect(statsDoc.parse('nope', 1)).toBeUndefined();
});

test.each([
  ['', 'never'],
  ['2026-05-10T17:59:30', 'just now'],
  ['2026-05-10T17:30:00', '30 min ago'],
  ['2026-05-10T09:00:00', '9 h ago'],
  ['2026-05-09T23:00:00', 'yesterday'],
  ['2026-05-01T10:00:00', '9 days ago'],
  ['2026-01-01T10:00:00', 'Jan 01, 2026'],
  ['garbage', '—'],
])('formatAgo(%s) is "%s"', (iso, text) => {
  expect(formatAgo(iso, new Date('2026-05-10T18:00:00'))).toBe(text);
});
