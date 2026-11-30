import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const NAMES = ['Calculator', 'Chess', 'Snake', 'Star Siege', 'Sudoku', 'World Clock'];

const shelf = (page: Page) => page.locator('section').last();
const featured = (page: Page) => page.getByRole('region', { name: 'Last played' });
const links = (page: Page) => shelf(page).getByRole('link');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search apps' });
const card = (page: Page, name: string) => shelf(page).getByRole('link', { name, exact: true });
const star = (page: Page, name: string) =>
  shelf(page).getByRole('button', { name: `Favorite ${name}` });
const order = (page: Page) =>
  links(page).evaluateAll((all) => all.map((link) => link.getAttribute('data-id')));
const played = (page: Page, id: string) =>
  page.evaluate((app) => {
    const entry = { seconds: 0, sessions: 1, lastPlayed: new Date().toISOString() };
    localStorage.setItem('arcade-web:stats', JSON.stringify({ v: 1, data: { [app]: entry } }));
  }, id);

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('every app has a labelled cartridge', async ({ page }) => {
  await expect(links(page)).toHaveCount(NAMES.length);
  for (const [i, name] of NAMES.entries()) {
    await expect(links(page).nth(i)).toHaveAccessibleName(name);
    await expect(links(page).nth(i).locator('svg')).toBeVisible();
  }
});

test('the cartridges carry no filler', async ({ page }) => {
  await expect(page.getByText('Not ready yet')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Arcade' })).toBeVisible();
});

test('tabs filter by category', async ({ page }) => {
  await page.getByRole('radio', { name: 'Tools' }).check();
  await expect(links(page)).toHaveCount(2);
  await page.keyboard.press('ArrowLeft'); // the radio group changes with the arrows
  await expect(page.getByRole('radio', { name: 'Games' })).toBeChecked();
  await expect(links(page)).toHaveCount(4);
});

test('typing anywhere searches, and Esc clears', async ({ page }) => {
  await page.keyboard.type('su');
  await expect(search(page)).toBeFocused();
  await expect(search(page)).toHaveValue('su');
  await expect(links(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(search(page)).toHaveValue('');
  await expect(links(page)).toHaveCount(NAMES.length);
});

test('letters that are also controls are typed, not obeyed', async ({ page }) => {
  await page.keyboard.type('swda');
  await expect(search(page)).toHaveValue('swda');
});

test('a search with no match says so and can be cleared', async ({ page }) => {
  await search(page).fill('zzz');
  await expect(page.getByRole('heading', { name: 'No apps match "zzz"' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(links(page)).toHaveCount(NAMES.length);
});

test('a favorite moves to the front of the shelf, once, and stays there', async ({ page }) => {
  await card(page, 'Snake').hover();
  await star(page, 'Snake').click();
  await expect(star(page, 'Snake')).toHaveAttribute('aria-pressed', 'true');
  expect((await order(page))[0]).toBe('snake');
  await expect(links(page)).toHaveCount(NAMES.length); // no second copy
  await expect(page.locator('li.divided')).toHaveCount(1);
  expect(new URL(page.url()).hash).toBe(''); // the star doesn't open the app
  await page.reload();
  expect((await order(page))[0]).toBe('snake');
  await card(page, 'Snake').hover();
  await star(page, 'Snake').click();
  expect((await order(page))[0]).toBe('calculator');
  await expect(page.locator('li.divided')).toHaveCount(0);
});

test('arrows move between cartridges, Ctrl+D favorites and Enter opens', async ({ page }) => {
  await page.keyboard.press('ArrowDown');
  await expect(card(page, 'Calculator')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(card(page, 'Chess')).toBeFocused();
  await page.keyboard.press('Control+d');
  await expect(star(page, 'Chess')).toHaveAttribute('aria-pressed', 'true');
  await expect(card(page, 'Chess')).toBeFocused(); // the same app, now in front
  expect((await order(page))[0]).toBe('chess');
  await page.keyboard.press('ArrowRight');
  await expect(card(page, 'Calculator')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Calculator' })).toBeVisible();
});

test('arrows reach the tabs and search, and Space opens a cartridge', async ({ page }) => {
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.toolbar input:focus')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await card(page, 'Snake').focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { level: 1, name: 'Snake' })).toBeVisible();
});

test('returning keeps the search and the selected cartridge', async ({ page }) => {
  await page.keyboard.type('s');
  await card(page, 'Sudoku').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Sudoku' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search(page)).toHaveValue('s');
  await expect(card(page, 'Sudoku')).toBeFocused();
});

test('the last played app stands in the console, taken off the shelf', async ({ page }) => {
  await expect(featured(page)).toHaveCount(0);
  await played(page, 'snake');
  await page.reload();
  await expect(featured(page).getByRole('heading', { name: 'Snake' })).toBeVisible();
  await expect(featured(page)).toContainText('Played just now');
  await expect(card(page, 'Snake')).toHaveCount(0);
  await expect(links(page)).toHaveCount(NAMES.length - 1);
  await search(page).fill('sn');
  await expect(featured(page)).toHaveCount(0);
  await expect(card(page, 'Snake')).toBeVisible();
  await search(page).fill('');
  await featured(page).getByRole('link', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
});

test('returning from a game focuses it in the console', async ({ page }) => {
  await card(page, 'Snake').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(featured(page).getByRole('link', { name: 'Snake', exact: true })).toBeFocused();
});

test('the console fits the screen and is reachable with arrows', async ({ page }) => {
  await played(page, 'snake');
  await page.reload();
  await page.keyboard.press('ArrowDown');
  await expect(featured(page).getByRole('link', { name: 'Snake', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(shelf(page).locator('a:focus')).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('an unfinished app points to the original and does not count as played', async ({ page }) => {
  await card(page, 'Sudoku').click();
  await expect(page.getByRole('heading', { name: 'Not ready yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play the original version' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(links(page)).toHaveCount(NAMES.length);
  await expect(featured(page)).toHaveCount(0);
});

test('the description follows the pointer, or sits on the card', async ({ page, isMobile }) => {
  const description = 'Eat, grow and go faster.';
  if (isMobile) {
    await expect(card(page, 'Snake').getByText(description)).toBeInViewport();
    await expect(star(page, 'Snake')).toHaveCSS('opacity', '1');
    return;
  }
  await expect(page.locator('.bar')).toHaveCount(0);
  await card(page, 'Snake').hover();
  await expect(page.locator('.bar')).toContainText(description);
});

test('the help button lists the keys', async ({ page, isMobile }) => {
  const help = page.getByRole('button', { name: 'Keyboard controls' });
  if (isMobile) return expect(help).toBeHidden();
  await expect(page.getByText('Clear search')).toBeHidden();
  await page.keyboard.press('?');
  await expect(page.getByText('Clear search')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Clear search')).toBeHidden();
});

test('the shelf fits the screen: two across on a phone', async ({ page, isMobile }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  const tops = await links(page).evaluateAll((all) =>
    all.map((link) => Math.round(link.getBoundingClientRect().top)),
  );
  const across = tops.filter((top) => top === tops[0]).length;
  if (isMobile) expect(across).toBe(2);
  else expect(across).toBeGreaterThanOrEqual(4);
  for (const target of await page.getByRole('button', { name: /^Favorite / }).all()) {
    const box = (await target.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(40);
  }
});

test('a gamepad walks the shelf and opens an app', async ({ page }) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    const pad = { index: 0, id: 'Test pad', axes: [0, 0], buttons };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    Object.assign(window, { pad });
  });
  await page.reload();
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  const press = async (button: number) => {
    for (const pressed of [true, false]) {
      await page.evaluate(
        ([i, value]) => {
          const { pad } = window as unknown as { pad: { buttons: { pressed: boolean }[] } };
          pad.buttons[i as number]!.pressed = value as boolean;
        },
        [button, pressed] as const,
      );
      await page.waitForTimeout(60);
    }
  };
  await press(13); // down: the first cartridge
  await expect(card(page, 'Calculator')).toBeFocused();
  await press(15); // right
  await press(0); // A
  await expect(page.getByRole('heading', { level: 1, name: 'Chess' })).toBeVisible();
  await press(1); // B: the pause menu
  await press(13); // down to Restart
  await press(13); // down to Back to menu
  await press(0); // A
  // Chess has now been played, so it stands in the console.
  await expect(featured(page).getByRole('link', { name: 'Chess', exact: true })).toBeFocused();
});
