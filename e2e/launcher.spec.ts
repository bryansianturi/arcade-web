import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const NAMES = ['Calculator', 'Chess', 'Snake', 'Star Siege', 'Sudoku', 'World Clock'];

const section = (page: Page, name: string) => page.getByRole('region', { name });
const shelf = (page: Page) => page.locator('section').last();
const links = (page: Page) => shelf(page).getByRole('link');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search apps' });
const card = (page: Page, name: string) => shelf(page).getByRole('link', { name, exact: true });
const star = (page: Page, name: string) =>
  shelf(page).getByRole('button', { name: `Favorite ${name}` });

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
  await card(page, 'Chess').hover();
  await star(page, 'Chess').click();
  const favorite = section(page, 'Favorites').getByRole('link', { name: 'Chess' });
  // Small cartridges show the name; the description is still announced.
  await expect(favorite).toHaveAccessibleDescription(/^Full rules/);
  await expect(favorite.getByText(/^Full rules/)).toHaveCSS('width', '1px');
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

test('the star adds a favorite without opening the app, and it persists', async ({ page }) => {
  await expect(section(page, 'Favorites')).toHaveCount(0);
  await card(page, 'Chess').hover();
  await star(page, 'Chess').click();
  await expect(section(page, 'Favorites').getByRole('link', { name: 'Chess' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.reload();
  await expect(section(page, 'Favorites').getByRole('link', { name: 'Chess' })).toBeVisible();
  await section(page, 'Favorites').getByRole('button', { name: 'Favorite Chess' }).click();
  await expect(section(page, 'Favorites')).toHaveCount(0);
});

test('arrows move between cartridges, Ctrl+D favorites and Enter opens', async ({ page }) => {
  await page.keyboard.press('ArrowDown');
  await expect(card(page, 'Calculator')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(card(page, 'Chess')).toBeFocused();
  await page.keyboard.press('Control+d');
  await expect(section(page, 'Favorites').getByRole('link', { name: 'Chess' })).toBeVisible();
  await expect(card(page, 'Chess')).toBeFocused(); // the same app stays selected
  await page.keyboard.press('ArrowUp');
  await expect(section(page, 'Favorites').getByRole('link', { name: 'Chess' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Chess' })).toBeVisible();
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

test('recently played comes from saved play times', async ({ page }) => {
  await page.evaluate(() => {
    const entry = { seconds: 0, sessions: 1, lastPlayed: new Date().toISOString() };
    localStorage.setItem('arcade-web:stats', JSON.stringify({ v: 1, data: { snake: entry } }));
  });
  await page.reload();
  const snake = section(page, 'Recently played').getByRole('link', { name: 'Snake' });
  await expect(snake).toHaveAccessibleDescription('Played just now');
  await search(page).fill('s');
  await expect(section(page, 'Recently played')).toHaveCount(0);
});

test('an unfinished app points to the original and does not count as played', async ({ page }) => {
  await card(page, 'Chess').click();
  await expect(page.getByRole('heading', { name: 'Not ready yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play the original version' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(links(page)).toHaveCount(NAMES.length);
  await expect(section(page, 'Recently played')).toHaveCount(0);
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
  await press(1); // B
  await expect(card(page, 'Chess')).toBeFocused();
});
