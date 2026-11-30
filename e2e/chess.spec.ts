import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const status = (page: Page) => page.getByRole('heading', { level: 2 });
const moves = (page: Page) => page.getByRole('list', { name: 'Moves' }).getByRole('listitem');
const board = (page: Page) => page.locator('canvas');

/** Where a square's centre is on screen (board field: 24 frame, 80 squares, 688 wide). */
async function at(page: Page, name: string, flipped = false) {
  const box = (await board(page).boundingBox())!;
  const file = 'abcdefgh'.indexOf(name[0]!);
  const rank = Number(name[1]) - 1;
  const col = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  const scale = box.width / 688;
  return { x: box.x + (24 + col * 80 + 40) * scale, y: box.y + (24 + row * 80 + 40) * scale };
}

async function click(page: Page, ...squares: string[]) {
  for (const name of squares) {
    const point = await at(page, name);
    await page.mouse.click(point.x, point.y);
  }
}

async function open(page: Page, game?: object) {
  if (game) {
    await page.addInitScript((data) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('arcade-web:apps/chess', JSON.stringify({ v: 1, data }));
        sessionStorage.setItem('seeded', 'yes');
      }
    }, game);
  }
  await page.goto('./#/app/chess');
  await expect(board(page)).toBeVisible();
}

const twoPlayers = { moves: [], vsCpu: false, level: 'medium', human: 'w' };

test('a move, and the computer in its worker answers', async ({ page }) => {
  await open(page);
  const worker = page.waitForEvent('worker');
  await click(page, 'e2', 'e4');
  await expect(moves(page)).toContainText('e4');
  await worker;
  await expect(status(page)).toHaveText('Your move', { timeout: 15_000 });
  await expect(moves(page).first().locator('span')).toHaveCount(3); // number and two moves
  await page.reload();
  await expect(moves(page).first().locator('span')).toHaveCount(3);
});

test('Hard answers while the page stays responsive', async ({ page }) => {
  await open(page, { moves: [], vsCpu: true, level: 'hard', human: 'w' });
  await click(page, 'd2', 'd4');
  await expect(status(page)).toHaveText('Thinking…');
  // Frames keep coming while the engine searches.
  const worst = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        let last = performance.now();
        let longest = 0;
        let frames = 0;
        const frame = (now: number) => {
          longest = Math.max(longest, now - last);
          last = now;
          if (++frames < 30) requestAnimationFrame(frame);
          else done(longest);
        };
        requestAnimationFrame(frame);
      }),
  );
  expect(worst).toBeLessThan(250);
  await expect(status(page)).toHaveText('Your move', { timeout: 15_000 });
});

test('dragging moves a piece', async ({ page }) => {
  await open(page, twoPlayers);
  const from = await at(page, 'g1');
  const to = await at(page, 'f3');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(moves(page)).toContainText('Nf3');
});

test('the keyboard plays, and every square is read out', async ({ page }) => {
  await open(page, twoPlayers);
  const spoken = page.locator('.board [aria-live]').first();
  await page.keyboard.press('ArrowUp'); // shows the cursor
  await expect(spoken).toHaveText('e2, white pawn');
  await page.keyboard.press('Space');
  await expect(spoken).toHaveText('e2, white pawn, selected');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(spoken).toHaveText('e4, empty, can move here');
  await page.keyboard.press('Enter');
  await expect(moves(page)).toContainText('e4');
  await expect(page.locator('.board [aria-live]').last()).toHaveText('White: e4');
  await page.keyboard.press('u');
  await expect(moves(page)).toHaveCount(0);
});

test('checkmate is announced and a new game starts', async ({ page }) => {
  await open(page, { ...twoPlayers, moves: ['f2f3', 'e7e5', 'g2g4'] });
  await click(page, 'd8', 'h4');
  await expect(status(page)).toHaveText('Black wins');
  await expect(page.getByText('Checkmate')).toBeVisible();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(status(page)).toHaveText('White to move');
  await expect(moves(page)).toHaveCount(0);
});

test('beating the computer unlocks achievements', async ({ page }) => {
  await open(page, {
    moves: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6'],
    vsCpu: true,
    level: 'hard',
    human: 'w',
  });
  await click(page, 'h5', 'f7');
  await expect(status(page)).toHaveText('You win');
  await expect(page.getByText('Checkmate!')).toBeVisible();
  await expect(page.getByText('Deep thinker')).toBeVisible();
});

test('promotion offers four pieces; Esc closes the choice, not the game', async ({ page }) => {
  const line = ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'd7d6'];
  await open(page, { ...twoPlayers, moves: line });
  await click(page, 'b7', 'a8');
  await expect(page.getByRole('button', { name: 'queen' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'queen' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await click(page, 'b7', 'a8');
  await page.getByRole('button', { name: 'knight' }).click();
  await expect(moves(page).last()).toContainText('bxa8=N');
  await expect(page.getByText('Promotion', { exact: true })).toBeVisible();
});

test('options change the game', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: '2 players' }).check();
  await expect(page.getByRole('radio', { name: 'Hard' })).toHaveCount(0);
  await expect(status(page)).toHaveText('White to move');
  await page.getByRole('radio', { name: 'vs Computer' }).check();
  await page.getByRole('radio', { name: 'Play Black' }).check();
  await expect(moves(page)).toHaveCount(1, { timeout: 15_000 }); // the computer opens
});

test('the pause menu holds the computer, and Restart starts over', async ({ page }) => {
  await open(page);
  await click(page, 'e2', 'e4');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(3000);
  await expect(moves(page).first().locator('span')).toHaveCount(2); // no reply yet
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(moves(page).first().locator('span')).toHaveCount(3);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(moves(page)).toHaveCount(0);
});

test('the board fits a phone, upright and on its side', async ({ page }) => {
  await open(page, twoPlayers);
  for (const size of [
    { width: 360, height: 740 },
    { width: 740, height: 360 },
  ]) {
    await page.setViewportSize(size);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    const box = (await board(page).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(260);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await expect(status(page)).toBeInViewport();
  }
});

test('a resumed game shows its latest move', async ({ page }) => {
  const knights = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  const opening = ['e2e4', 'e7e5', 'b1c3', 'b8c6', 'f1c4', 'f8c5'];
  await open(page, { ...twoPlayers, moves: [...opening, ...knights, 'd2d3', 'd7d6'] });
  await expect(moves(page).last()).toBeInViewport({ ratio: 0.9 });
});
