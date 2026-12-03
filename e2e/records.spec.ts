import type { Page } from '@playwright/test';
import { SnakeGame } from '../src/apps/snake/logic';
import { createRng } from '../src/framework/rng';
import { expect, test } from './fixtures';

/** A seed whose first apple lies straight ahead of the snake. */
const AHEAD = (() => {
  for (let seed = 1; ; seed++) {
    const { food } = new SnakeGame(30, 20, false, createRng(seed));
    if (food?.y === 10 && food.x > 17) return seed;
  }
})();

const screen = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });
const tab = (page: Page, name: string) => page.getByRole('radio', { name });
const stored = (page: Page, name: string) =>
  page.evaluate((key) => {
    const text = localStorage.getItem(`arcade-web:${key}`);
    return text ? (JSON.parse(text) as { data: unknown }).data : null;
  }, name);

async function playSnake(page: Page) {
  await page.addInitScript((seed) => (Math.random = () => seed / 2 ** 32), AHEAD);
  await page.goto('./#/app/snake');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible({ timeout: 10_000 });
}

test('the launcher leads to the records, and Back returns in one step', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Records' }).click();
  await expect(screen(page, 'High scores')).toBeVisible();
  await tab(page, 'Achievements').check();
  await expect(screen(page, 'Achievements')).toBeVisible();
  await expect(page).toHaveTitle('Achievements - Arcade');
  await tab(page, 'Stats').check();
  await expect(screen(page, 'Stats')).toBeVisible();
  await back(page).click();
  await expect(page.getByRole('link', { name: 'Records' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
});

test('empty records say what is there to do', async ({ page }) => {
  await page.goto('./#/scores');
  await expect(page.getByRole('listitem')).toHaveCount(1); // Snake keeps scores
  await expect(page.locator('dd.none')).toHaveText(['—', '—']);
  await tab(page, 'Achievements').check();
  await expect(page.getByText('0 of 7 unlocked')).toBeVisible(); // Chess and Snake
  await tab(page, 'Stats').check();
  await expect(page.getByText('Play something and your stats will show up here')).toBeVisible();
});

test('playing Snake fills all three screens', async ({ page }) => {
  await playSnake(page);
  await back(page).click();

  await page.goto('./#/scores');
  const row = page.getByRole('listitem').filter({ hasText: 'Snake' });
  await expect(row.locator('dd:not(.date):not(.none)')).toHaveText(/^[1-9]\d*$/);
  await expect(row).toContainText(/Wrap\s*—/);

  await tab(page, 'Achievements').check();
  await expect(page.getByText('1 of 7 unlocked')).toBeVisible();
  const snake = page.getByRole('region', { name: 'Snake' });
  await expect(snake.getByRole('listitem').filter({ hasText: 'First bite' })).toContainText(
    /Unlocked \w{3} \d/,
  );

  await tab(page, 'Stats').check();
  const played = page.getByRole('row', { name: /Snake/ });
  await expect(played).toContainText('just now');
  await expect(page.locator('dl')).toContainText('1 of 3');
});

test('play time counts while playing, not while paused', async ({ page }) => {
  await page.clock.install();
  await page.goto('./#/app/calculator');
  await expect(page.locator('.calculator')).toBeVisible();
  await page.clock.runFor(10_000);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.clock.runFor(60_000);
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.getByRole('link', { name: 'Records' })).toBeVisible();
  const stats = (await stored(page, 'stats')) as { calculator: { seconds: number } };
  expect(stats.calculator.seconds).toBeGreaterThanOrEqual(9);
  expect(stats.calculator.seconds).toBeLessThan(13);
});

test('long play is saved before the app is left', async ({ page }) => {
  await page.clock.install();
  await page.goto('./#/app/calculator');
  await expect(page.locator('.calculator')).toBeVisible();
  await page.clock.runFor(35_000);
  const seconds = async () =>
    ((await stored(page, 'stats')) as { calculator: { seconds: number } }).calculator.seconds;
  expect(await seconds()).toBeGreaterThanOrEqual(30);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
  expect(await seconds()).toBeGreaterThanOrEqual(34);
});

test('resetting high scores takes two presses and removes the best run', async ({ page }) => {
  await playSnake(page);
  await expect(page.getByRole('button', { name: 'Watch best run' })).toBeVisible();
  await page.goto('./#/settings');
  await page.getByRole('button', { name: 'Reset high scores' }).click();
  expect(await stored(page, 'scores')).not.toEqual({});
  await page.getByRole('button', { name: 'Click again to confirm' }).click();
  await expect(page.getByRole('button', { name: 'Scores cleared' })).toBeDisabled();
  expect(await stored(page, 'scores')).toEqual({});
  await page.goto('./#/app/snake');
  await expect(page.getByRole('button', { name: 'Watch best run' })).toHaveCount(0);
  await page.goto('./#/achievements');
  await expect(page.getByText('1 of 7 unlocked')).toBeVisible(); // achievements stay
});

test('a chess win shows among the achievements', async ({ page }) => {
  await page.addInitScript(() => {
    const unlocked = { 'chess/win': '2026-12-01T10:00:00Z' };
    localStorage.setItem('arcade-web:achievements', JSON.stringify({ v: 1, data: unlocked }));
  });
  await page.goto('./#/achievements');
  const chess = page.getByRole('region', { name: 'Chess' });
  await expect(chess).toContainText('1 / 3');
  await expect(chess).toContainText('Unlocked Dec 1, 2026');
});

test('the record screens fit a narrow phone', async ({ page }) => {
  await playSnake(page);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const hash of ['', 'scores', 'achievements', 'stats', 'settings']) {
    await page.goto(`./#/${hash}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, hash).toBe(0);
  }
});
