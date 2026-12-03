// Ported from tests/test_stats.py. The screen's rows are tested in screens/records.test.ts.
import { expect, test } from 'vitest';
import {
  SAVE_EVERY,
  addTime,
  createPlayTimer,
  endSession,
  formatAgo,
  formatDuration,
  mostPlayed,
  recent,
  startSession,
  statsDoc,
  totals,
} from './stats';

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

test('play time, totals and the most played app', () => {
  let stats = startSession({}, 'snake', new Date('2026-05-01T12:00:00'));
  stats = addTime(stats, 'snake', 12.5);
  stats = endSession(stats, 'snake', new Date('2026-05-01T12:05:00'));
  stats = startSession(stats, '2048', new Date('2026-05-01T12:06:00'));
  stats = addTime(stats, '2048', 3);
  expect(stats.snake).toMatchObject({ seconds: 12.5, sessions: 1 });
  expect(new Date(stats.snake!.lastPlayed)).toEqual(new Date('2026-05-01T12:05:00'));
  expect(totals(stats)).toEqual({ seconds: 15.5, sessions: 2 });
  expect(mostPlayed(stats)).toBe('snake');
  expect(mostPlayed(stats, new Set(['2048']))).toBe('2048');
  expect(mostPlayed({})).toBeUndefined();
  expect(addTime(stats, 'snake', -5)).toBe(stats);
});

test('ties on time go to the app opened more often', () => {
  let stats = startSession({}, 'a', new Date());
  stats = startSession(startSession(stats, 'b', new Date()), 'b', new Date());
  expect(mostPlayed(stats)).toBe('b');
});

test.each([
  [42, '42s'],
  [754, '12m'],
  [5400, '1h 30m'],
])('formatDuration(%i) is %s', (seconds, text) => {
  expect(formatDuration(seconds)).toBe(text);
});

function timer() {
  const clock = { now: 0 };
  const added: number[] = [];
  const play = createPlayTimer(
    () => clock.now,
    (seconds) => added.push(seconds),
  );
  /** Time passing, with the once-a-second tick the page gives it. */
  const pass = (seconds: number) => {
    for (let i = 0; i < seconds; i++) {
      clock.now += 1000;
      play.tick();
    }
  };
  const total = () => added.reduce((a, b) => a + b, 0);
  return { clock, added, play, pass, total };
}

test('time counts only while playing, and pausing saves it', () => {
  const { play, pass, total } = timer();
  pass(5); // not started
  play.setActive(true);
  pass(3);
  play.setActive(false); // paused
  expect(total()).toBe(3);
  pass(60);
  play.setActive(true);
  pass(2);
  play.setActive(false);
  expect(total()).toBe(5);
});

test('long play is saved periodically, so a closed tab loses little', () => {
  const { added, play, pass } = timer();
  play.setActive(true);
  pass(SAVE_EVERY * 2 + 5);
  expect(added).toEqual([SAVE_EVERY, SAVE_EVERY]);
});

test('a computer that slept does not count the sleep', () => {
  const { clock, play, total } = timer();
  play.setActive(true);
  clock.now += 3_600_000;
  play.tick();
  play.setActive(false);
  expect(total()).toBeLessThanOrEqual(5);
});
