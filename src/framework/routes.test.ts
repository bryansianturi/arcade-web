import { expect, test } from 'vitest';
import { appHref, parseRoute } from './routes';

test.each([
  ['', { name: 'home' }],
  ['#/', { name: 'home' }],
  ['#/settings', { name: 'settings' }],
  ['#/controls', { name: 'controls' }],
  ['#/scores', { name: 'scores' }],
  ['#/achievements', { name: 'achievements' }],
  ['#/stats', { name: 'stats' }],
  ['#/app/snake', { name: 'app', id: 'snake' }],
  ['#/app/2048', { name: 'app', id: '2048' }],
  ['#/app/', { name: 'not-found' }],
  ['#/app/../x', { name: 'not-found' }],
  ['#/nope', { name: 'not-found' }],
])('%s', (hash, route) => {
  expect(parseRoute(hash)).toEqual(route);
});

test('app links parse back', () => {
  expect(parseRoute(appHref('focus_timer'))).toEqual({ name: 'app', id: 'focus_timer' });
});
