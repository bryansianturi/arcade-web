import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const slot = (page: Page, action: string, which = 'primary') =>
  page.getByRole('button', { name: new RegExp(`^${action}, ${which} key`) });
const message = (page: Page) => page.getByRole('status');

async function rebind(page: Page, action: string, key: string, which = 'primary') {
  await slot(page, action, which).click();
  await page.keyboard.press(key);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./#/controls');
});

test('Settings leads here, and Esc or Back returns', async ({ page }) => {
  await page.goto('./#/settings');
  await page.getByRole('link', { name: 'Customize' }).click();
  await expect(page.getByRole('heading', { name: 'Controls' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.goForward();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('a new key is saved and works in a game', async ({ page }) => {
  await rebind(page, 'Right', 'j');
  await expect(slot(page, 'Right')).toHaveText('J');
  await expect(message(page)).toHaveText('J → Right');
  await page.reload();
  await expect(slot(page, 'Right')).toHaveText('J');

  await page.goto('./#/app/template');
  await page.getByRole('button', { name: 'Start' }).click();
  const atStart = () =>
    page.locator('canvas').evaluate((node: HTMLCanvasElement) => {
      const scale = node.width / 480;
      return node.getContext('2d')!.getImageData(4 * scale, 4 * scale, 1, 1).data[2] === 255;
    });
  await expect.poll(atStart).toBe(true);
  await page.keyboard.down('j');
  await page.waitForTimeout(300);
  await page.keyboard.up('j');
  expect(await atStart()).toBe(false);
});

test('starting a capture with the keyboard, binding Space and Enter', async ({ page }) => {
  await slot(page, 'Up').focus();
  await page.keyboard.press('Enter');
  await expect(slot(page, 'Up')).toHaveText('Press a key…');
  await page.keyboard.press('Space');
  await expect(slot(page, 'Up')).toHaveText('Space');
  await expect(slot(page, 'Action / confirm')).toHaveText('Enter'); // Space moved
  await page.keyboard.press('Space'); // opens a capture again, from the focused button
  await expect(slot(page, 'Up')).toHaveText('Press a key…');
  await page.keyboard.press('Enter');
  await expect(slot(page, 'Up')).toHaveText('Enter');
});

test('Esc cancels, Backspace clears, and pause keeps a key', async ({ page }) => {
  await rebind(page, 'Left', 'Escape');
  await expect(slot(page, 'Left')).toHaveText('←');
  await expect(page.getByRole('heading', { name: 'Controls' })).toBeVisible();
  await rebind(page, 'Left', 'Backspace');
  await expect(slot(page, 'Left')).toHaveText('A');
  await rebind(page, 'Pause / back', 'Backspace');
  await expect(message(page)).toHaveText('Pause needs at least one key');
  await expect(slot(page, 'Pause / back')).toHaveText('Esc');
});

test('reserved keys are refused', async ({ page }) => {
  await rebind(page, 'Up', 'Tab');
  await expect(message(page)).toHaveText('Tab is reserved');
  await expect(slot(page, 'Up')).toHaveText('↑');
});

test('clicking elsewhere gives up, and reset restores the defaults', async ({ page }) => {
  await slot(page, 'Up').click();
  await page.getByRole('heading', { name: 'Controls' }).click();
  await expect(slot(page, 'Up')).toHaveText('↑');
  await rebind(page, 'Up', 'i');
  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(slot(page, 'Up')).toHaveText('↑');
  await expect(message(page)).toHaveText('Default controls restored');
});

test('arrows move between the slots', async ({ page }) => {
  await slot(page, 'Up').focus();
  await page.keyboard.press('ArrowRight');
  await expect(slot(page, 'Up', 'alternative')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(slot(page, 'Down', 'alternative')).toBeFocused();
});

test('nothing scrolls sideways', async ({ page }) => {
  for (const hash of ['#/controls', '#/settings']) {
    await page.goto(`./${hash}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  }
});
