import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const key = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const expression = (page: Page) => page.locator('.expression');
const line = (page: Page) => page.locator('.display p');
const history = (page: Page) => page.getByRole('list', { name: 'History' }).getByRole('listitem');

async function click(page: Page, names: string[]) {
  for (const name of names) await key(page, name).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./#/app/calculator');
  await expect(expression(page)).toHaveText('0');
});

test('the keys calculate, with a preview and a tape', async ({ page }) => {
  await click(page, ['1', '2', 'Add', '3', 'Multiply', '2']);
  await expect(expression(page)).toHaveText('12+3×2');
  await expect(line(page)).toHaveText('= 18');
  await key(page, 'Equals').click();
  await expect(expression(page)).toHaveText('18');
  await expect(history(page)).toHaveText([/12\+3×2 =\s*18/]);
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
});

test('typing works, and decimals are exact', async ({ page }) => {
  await page.keyboard.type('0.1+0.2');
  await page.keyboard.press('Enter');
  await expect(expression(page)).toHaveText('0.3');
  await page.keyboard.type('c2x(3');
  await page.keyboard.press('Enter');
  await expect(expression(page)).toHaveText('6');
  await page.keyboard.press('Backspace');
  await expect(expression(page)).toHaveText('0');
  await expect(history(page)).toHaveCount(2);
});

test('after clicking a key, Enter evaluates instead of pressing it again', async ({ page }) => {
  await click(page, ['7', 'Add', '5']);
  await page.keyboard.press('Enter');
  await expect(expression(page)).toHaveText('12');
});

test('a key reached with the keyboard is pressed by Enter, and arrows move', async ({ page }) => {
  await page.keyboard.press('ArrowDown'); // the first key
  await expect(key(page, 'Clear')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(key(page, '7')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(expression(page)).toHaveText('78');
});

test('errors are explained and typing starts over', async ({ page }) => {
  await page.keyboard.type('1/0=');
  await expect(line(page)).toHaveText("Can't divide by zero");
  await page.keyboard.type('4');
  await expect(expression(page)).toHaveText('4');
  await expect(line(page)).toHaveText('= 4');
});

test('Esc closes the key help, then opens the menu, where keys do nothing', async ({
  page,
  isMobile,
}) => {
  const help = page.getByRole('button', { name: 'Keyboard controls' });
  if (!isMobile) {
    await help.click();
    await expect(page.getByText('Evaluate')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Evaluate')).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.type('9');
  await page.keyboard.press('Escape');
  await expect(expression(page)).toHaveText('0');
});

test('the whole device fits a phone, upright and on its side', async ({ page }) => {
  const sizes = [
    { width: 360, height: 740 },
    { width: 740, height: 360 },
  ];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.keyboard.type('1+1=');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    for (const name of ['Clear', 'Equals', '0']) {
      const box = (await key(page, name).boundingBox())!;
      expect(box.y + box.height, `${name} at ${size.width}`).toBeLessThanOrEqual(size.height);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await expect(history(page).last()).toBeInViewport();
  }
});

test('every key can be read in both themes', async ({ page }) => {
  const colors = { light: 'rgb(188, 42, 46)', dark: 'rgb(235, 116, 120)' };
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(key(page, 'Clear')).toHaveCSS('color', colors[scheme]); // --danger-text
  }
});
