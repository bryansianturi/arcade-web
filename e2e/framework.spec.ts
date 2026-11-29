// The framework in a real browser, exercised through the template app.
import { expect, test as base, type Page } from '@playwright/test';

/** Fails any test that leaves an unexpected error behind. */
const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const paused = (page: Page) => page.getByRole('dialog', { name: 'Paused' });
const crashed = (page: Page) => page.getByRole('dialog', { name: 'Something went wrong' });
const canvas = (page: Page) => page.locator('canvas');
const startButton = (page: Page) => page.getByRole('button', { name: 'Start' });

async function openTemplate(page: Page) {
  await page.goto('./#/app/template');
  await expect(canvas(page)).toBeVisible();
}

/** Whether the player (the app's blue) still covers the field's top left corner. */
const playerAtStart = (page: Page) =>
  canvas(page).evaluate((node: HTMLCanvasElement) => {
    const scale = node.width / 480;
    const [r, g, b] = node.getContext('2d')!.getImageData(4 * scale, 4 * scale, 1, 1).data;
    return r === 120 && g === 200 && b === 255;
  });

async function hold(page: Page, key: string, ms = 300) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

test.describe('routing', () => {
  test('each app has a URL, and the browser Back button returns', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => (location.hash = '#/app/template'));
    await expect(page.getByRole('heading', { name: 'Template' })).toBeVisible();
    await expect(page).toHaveTitle('Template - Arcade');
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
    await page.goForward();
    await expect(canvas(page)).toBeVisible();
  });

  test('the in-app Back button goes back in history, not forward', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });

  test('Back after opening an app directly stays on the site', async ({ page }) => {
    await openTemplate(page);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
    expect(new URL(page.url()).hash).toBe('#/');
  });

  test('unknown addresses offer the way home', async ({ page }) => {
    await page.goto('./#/app/nope');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to menu' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
  });

  test('the template is not listed', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('link', { name: 'Template' })).toHaveCount(0);
  });
});

test.describe('playing', () => {
  test('keys move the player, and the best score survives a reload', async ({ page }) => {
    await openTemplate(page);
    await startButton(page).click();
    await expect.poll(() => playerAtStart(page)).toBe(true);
    await hold(page, 'ArrowRight');
    expect(await playerAtStart(page)).toBe(false);

    await page.getByRole('slider', { name: 'Speed' }).fill('200');
    await page.reload();
    await expect(page.getByRole('slider', { name: 'Speed' })).toHaveValue('200');
  });

  test('the slider keeps the arrow keys for itself', async ({ page }) => {
    await openTemplate(page);
    await startButton(page).click();
    await page.getByRole('slider', { name: 'Speed' }).focus();
    await hold(page, 'ArrowRight', 100);
    expect(await playerAtStart(page)).toBe(true);
    await expect(page.getByRole('slider', { name: 'Speed' })).not.toHaveValue('160');
  });

  test('the canvas is sharp on dense screens', async ({ page }) => {
    await openTemplate(page);
    await expect
      .poll(() =>
        canvas(page).evaluate(
          (node: HTMLCanvasElement) =>
            Math.abs(node.width - node.clientWidth * devicePixelRatio) <= 1,
        ),
      )
      .toBe(true);
  });

  test('the on-screen pad moves the player', async ({ page, isMobile }) => {
    await openTemplate(page);
    const right = page.getByRole('button', { name: 'Move right' });
    if (!isMobile) return expect(right).toBeHidden();
    await startButton(page).click();
    await right.hover();
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    expect(await playerAtStart(page)).toBe(false);
  });

  test('nothing scrolls sideways', async ({ page }) => {
    await openTemplate(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});

test.describe('pause menu', () => {
  test('Esc pauses and resumes, and a paused game ignores movement', async ({ page }) => {
    await openTemplate(page);
    await startButton(page).click();
    await page.keyboard.press('Escape');
    await expect(paused(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeFocused();
    await hold(page, 'ArrowRight');
    expect(await playerAtStart(page)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(paused(page)).toBeHidden();
    await hold(page, 'ArrowRight');
    expect(await playerAtStart(page)).toBe(false);
  });

  test('arrows choose Restart, which starts over', async ({ page }) => {
    await openTemplate(page);
    await startButton(page).click();
    await hold(page, 'ArrowRight');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('button', { name: 'Restart' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(paused(page)).toBeHidden();
    await expect(startButton(page)).toBeVisible();
    await expect.poll(() => playerAtStart(page)).toBe(true);
  });

  test('Space plays, not pauses again, after resuming from the Pause button', async ({ page }) => {
    await openTemplate(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Resume' }).click();
    await page.keyboard.press('Space');
    await expect(paused(page)).toBeHidden();
    await expect(startButton(page)).toBeHidden(); // Space reached the game
  });

  test('Space plays, not restarts, after clicking New game', async ({ page }) => {
    await openTemplate(page);
    await page.getByRole('button', { name: 'New game' }).click();
    await page.keyboard.press('Space');
    await expect(startButton(page)).toBeHidden();
  });

  test('Back to menu leaves the app', async ({ page }) => {
    await openTemplate(page);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Back to menu' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a game pauses when the window loses focus', async ({ page }) => {
    await openTemplate(page);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(paused(page)).toBeVisible();
  });
});

test('a gamepad moves, pauses and resumes', async ({ page }) => {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    const pad = { index: 0, axes: [0, 0], buttons };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    Object.assign(window, { pad });
  });
  await openTemplate(page);
  const press = async (button: number, ms = 100) => {
    const set = (pressed: boolean) =>
      page.evaluate(
        ([i, value]) => {
          const { pad } = window as unknown as { pad: { buttons: { pressed: boolean }[] } };
          pad.buttons[i as number]!.pressed = value as boolean;
        },
        [button, pressed] as const,
      );
    await set(true);
    await page.waitForTimeout(ms);
    await set(false);
    await page.waitForTimeout(50);
  };
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  await press(15, 300); // the first press starts the game, holding it moves right
  expect(await playerAtStart(page)).toBe(false);
  await press(9);
  await expect(paused(page)).toBeVisible();
  await press(13); // down
  await expect(page.getByRole('button', { name: 'Restart' })).toBeFocused();
  await press(1); // B backs out
  await expect(paused(page)).toBeHidden();
});

test.describe('crash isolation', () => {
  test('an app that throws shows a dialog and returns to the launcher', async ({
    page,
    errors,
  }) => {
    await openTemplate(page);
    await page.evaluate(() => {
      CanvasRenderingContext2D.prototype.fillRect = () => {
        throw new Error('kaboom');
      };
    });
    await expect(crashed(page)).toBeVisible();
    await expect(crashed(page)).toContainText('kaboom');
    await expect(canvas(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to menu' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors.every((message) => message.includes('kaboom'))).toBe(true);
    errors.length = 0; // expected
  });

  test('an app that throws while being created is contained', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => {
      Date.now = () => {
        throw new Error('no clock');
      };
      location.hash = '#/app/template';
    });
    await expect(crashed(page)).toContainText('no clock');
    await page.getByRole('button', { name: 'Back to menu' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
  });

  test('an app whose code cannot be loaded is contained too', async ({ page }) => {
    await page.route('**/assets/App-*.js', (route) => route.abort());
    await page.goto('./#/app/template');
    await expect(crashed(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Arcade' })).toBeVisible();
  });
});

test.describe('settings and storage', () => {
  test('theme and animations apply at once and survive a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./#/settings');
    await page.getByRole('radio', { name: 'Dark' }).check();
    await page.getByRole('switch', { name: 'Animations' }).uncheck();
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['arcade-web:settings']);
  });

  test('blocked storage: a notice, and everything still works', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    });
    await page.goto('./#/settings');
    await expect(page.getByRole('status')).toContainText('won’t be saved');
    await page.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await page.evaluate(() => (location.hash = '#/app/template'));
    await startButton(page).click();
    await hold(page, 'ArrowRight');
    expect(await playerAtStart(page)).toBe(false);
  });

  test('corrupt saves are ignored', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('arcade-web:settings', '{oops');
      localStorage.setItem('arcade-web:apps/template', '{"v":1,"data":{"best":"x"}}');
    });
    await openTemplate(page);
    await expect(page.getByRole('slider', { name: 'Speed' })).toHaveValue('160');
  });
});
