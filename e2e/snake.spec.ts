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

const start = (page: Page) => page.getByRole('button', { name: 'Start', exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name });
const score = (page: Page) => page.locator('.hud strong');

test.beforeEach(async ({ page }) => {
  await page.goto('./#/app/snake');
  await expect(start(page)).toBeVisible();
});

test('the mode is chosen on the start screen and remembered', async ({ page }) => {
  await expect(page.getByRole('radio', { name: 'Walls' })).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Wrap-around' })).toBeChecked();
  await expect(start(page)).toBeVisible(); // left and right don't start the game
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Wrap-around' })).toBeChecked();
});

test('Space starts; hitting the fence ends the game', async ({ page }) => {
  await page.keyboard.press('Space');
  await expect(start(page)).toBeHidden();
  await expect(heading(page, 'Game over')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Play again' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Change mode' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(start(page)).toBeVisible();
});

test('eating scores, unlocks, saves the best and can be watched again', async ({ page }) => {
  await page.addInitScript((seed) => (Math.random = () => seed / 2 ** 32), AHEAD);
  await page.reload();
  await start(page).click();
  await expect(page.getByText('Achievement unlocked, Snake')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('First bite')).toBeVisible();
  await expect(heading(page, 'Game over')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/^New high score: [1-9]/)).toBeVisible();
  const final = await score(page).textContent();
  await expect(page.locator('.hud')).toContainText(`Best ${final}`);

  await page.getByRole('button', { name: 'Watch best run' }).click();
  await expect(page.getByText(`Best run: ${final}`)).toBeVisible();
  await expect(score(page)).toHaveText(final!, { timeout: 10_000 }); // the same run again
  await expect(start(page)).toBeVisible({ timeout: 10_000 });

  await page.reload();
  await expect(page.locator('.hud')).toContainText(`Best ${final}`);
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: /^Stop/ })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(start(page)).toBeVisible();
});

test('after the pause menu the game waits for Continue', async ({ page }) => {
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('p');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(heading(page, 'Paused')).toBeVisible();
  await page.waitForTimeout(2000); // long enough to hit the fence, if it moved
  await expect(heading(page, 'Game over')).toHaveCount(0);
  await page.keyboard.press('Space');
  await expect(heading(page, 'Paused')).toHaveCount(0);
  await expect(heading(page, 'Game over')).toBeVisible({ timeout: 10_000 });
});

test('swiping on the board starts the game', async ({ page }) => {
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + 12, box.y + box.height - 12);
  await page.mouse.down();
  await page.mouse.move(box.x + 12, box.y + box.height - 80, { steps: 4 });
  await page.mouse.up();
  await expect(start(page)).toBeHidden();
});

test('a phone gets a touch pad, on either side up', async ({ page, isMobile }) => {
  const pad = page.getByRole('button', { name: 'Move up' });
  if (!isMobile) return expect(pad).toBeHidden();
  const fits = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
  await expect(page.getByText('Turn your phone sideways')).toBeVisible();
  expect(await fits()).toBe(true);
  // Everything on the start card is inside the board's area.
  const field = (await page.locator('.field').boundingBox())!;
  const card = (await page.locator('.card').boundingBox())!;
  expect(card.height).toBeLessThanOrEqual(field.height);

  await page.setViewportSize({ width: 740, height: 360 });
  await expect(page.getByText('Turn your phone sideways')).toBeHidden();
  const canvas = (await page.locator('canvas').boundingBox())!;
  const up = (await pad.boundingBox())!;
  expect(up.x).toBeGreaterThan(canvas.x + canvas.width);
  expect(canvas.height).toBeGreaterThanOrEqual(180);
  expect(canvas.y + canvas.height).toBeLessThanOrEqual(360); // all of the board
  expect(up.y + up.height).toBeLessThanOrEqual(360);
  expect(await fits()).toBe(true);

  await pad.click();
  await expect(start(page)).toBeHidden();
});
