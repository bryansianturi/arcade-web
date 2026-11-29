import { expect, test } from '@playwright/test';

const BACKGROUND = { light: 'rgb(244, 244, 245)', dark: 'rgb(20, 20, 21)' };

for (const scheme of ['light', 'dark'] as const) {
  test(`loads in the ${scheme} theme without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./');

    await expect(page.getByRole('heading', { level: 1, name: 'Arcade' })).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', BACKGROUND[scheme]);

    // load() rejects when a font file is missing, and finds nothing for an unknown face.
    const faces = await page.evaluate(() =>
      Promise.all(
        [
          '400 16px Inter',
          '500 16px Inter',
          '600 16px Inter',
          '700 16px Inter',
          '600 16px "Bricolage Grotesque"',
        ].map(async (font) => (await document.fonts.load(font)).length),
      ),
    );
    expect(faces).toEqual([1, 1, 1, 1, 1]);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('an explicit theme beats the system preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  for (const theme of ['dark', 'light'] as const) {
    await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    await expect(page.locator('body')).toHaveCSS('background-color', BACKGROUND[theme]);
  }
});
