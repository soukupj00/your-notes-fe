import { expect, test } from '@playwright/test';
import { card, closeNote, newTextNote, skipTour, startNote } from './helpers.ts';

test.describe('checklist', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  test('a tap on the item text ticks it from the card', async ({ page }) => {
    await startNote(page, 'Checklist');
    await page.locator('.tiptap').click();
    await page.keyboard.type('Milk');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Bread');
    await page.getByRole('textbox', { name: 'Title' }).fill('Shopping');
    await closeNote(page);

    const shopping = card(page, 'Shopping');
    // On the glyphs: the paragraph spans the row, and its centre is the empty
    // run after a short word, which is the card rather than the control.
    await shopping.getByText('Milk').click({ position: { x: 6, y: 8 } });

    await expect(shopping.locator('li[data-checked="true"]')).toHaveCount(1);
    // The card was not opened by the tap.
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Past the end of the words the row is the card again.
    const bread = shopping.getByText('Bread');
    const box = await bread.boundingBox();
    if (!box) throw new Error('row not laid out');
    await bread.click({ position: { x: box.width - 6, y: 8 } });
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  // `reading-flow` is Chrome and Edge only (FE CLAUDE.md, Browser support); elsewhere Tab
  // walks the stored order.
  test('Tab follows the sunk order on a card and in the editor', async ({ page }) => {
    await startNote(page, 'Checklist');
    await page.locator('.tiptap').click();
    await page.keyboard.type('Alpha');
    for (const item of ['Bravo', 'Charlie', 'Delta']) {
      await page.keyboard.press('Enter');
      await page.keyboard.type(item);
    }
    await page.locator('.tiptap ul[data-type="taskList"] > li input').first().click();
    await page.getByRole('textbox', { name: 'Title' }).fill('Sunk');
    await closeNote(page);

    const sunk = card(page, 'Sunk');
    await sunk.locator('[data-slot="note-card-open"]').focus();
    const body = sunk.locator('.note-card-body');
    const boxes: string[] = [];
    for (let step = 0; step < 8 && boxes.length < 4; step++) {
      await page.keyboard.press('Tab');
      const name = await body.evaluate((el) => {
        const active = el.ownerDocument.activeElement;
        return active && el.contains(active) ? active.getAttribute('aria-label') : null;
      });
      if (name) boxes.push(name);
    }
    expect(boxes).toEqual(['Bravo', 'Charlie', 'Delta', 'Alpha']);

    await sunk.locator('[data-slot="note-card-open"]').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('textbox', { name: 'Title' }).focus();
    const editor = page.locator('.tiptap');
    const grips: string[] = [];
    for (let step = 0; step < 16 && grips.length < 4; step++) {
      await page.keyboard.press('Tab');
      const name = await editor.evaluate((el) => {
        const label = el.ownerDocument.activeElement?.getAttribute('aria-label');
        return label?.startsWith('Reorder ') ? label : null;
      });
      if (name) grips.push(name);
    }
    expect(grips).toEqual(['Reorder Bravo', 'Reorder Charlie', 'Reorder Delta', 'Reorder Alpha']);
  });

  test('the grip reorders an item, and the order is what is saved', async ({ page }) => {
    await startNote(page, 'Checklist');
    await page.locator('.tiptap').click();
    await page.keyboard.type('One');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Three');
    await page.getByRole('textbox', { name: 'Title' }).fill('Order');

    // Through the list: the editor's node view builds the `li` without the
    // `data-type` the stored markup carries.
    const rows = page.locator('.tiptap ul[data-type="taskList"] > li');
    const first = rows.nth(0);
    await first.hover();
    const grip = first.getByRole('button', { name: 'Reorder One' });
    const gripBox = await grip.boundingBox();
    const lastBox = await rows.nth(2).boundingBox();
    if (!gripBox || !lastBox) throw new Error('rows not laid out');

    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + gripBox.width / 2, lastBox.y + lastBox.height, { steps: 8 });
    await page.mouse.up();

    await expect(rows).toHaveText(['Two', 'Three', 'One']);

    await closeNote(page);
    const order = card(page, 'Order');
    await expect(order.locator('li[data-type="taskItem"]')).toHaveText(['Two', 'Three', 'One']);
  });

  test('with Sinking on, the arrow keys move a row past the rows drawn beside it', async ({
    page,
  }) => {
    await startNote(page, 'Checklist');
    await page.locator('.tiptap').click();
    for (const [i, words] of ['One', 'Two', 'Three', 'Four'].entries()) {
      if (i > 0) await page.keyboard.press('Enter');
      await page.keyboard.type(words);
    }
    const rows = page.locator('.tiptap ul[data-type="taskList"] > li');
    await rows.nth(1).getByRole('checkbox').check();
    const drawn = () =>
      rows.evaluateAll((lis) =>
        lis
          .map((li) => ({ words: li.textContent?.trim(), top: li.getBoundingClientRect().top }))
          .sort((a, b) => a.top - b.top)
          .map((row) => row.words)
      );
    await expect.poll(drawn).toEqual(['One', 'Three', 'Four', 'Two']);

    await page.getByRole('button', { name: 'Reorder One' }).focus();
    await page.keyboard.press('ArrowDown');

    await expect.poll(drawn).toEqual(['Three', 'One', 'Four', 'Two']);
    await expect(page.getByRole('status').filter({ hasText: 'moved' })).toHaveText(
      'One moved to position 2.'
    );
    await expect(page.getByRole('button', { name: 'Reorder One' })).toBeFocused();

    // The ticked row is alone in its group, so no key moves it: Up meets the seam, Down the end.
    const two = page.getByRole('button', { name: 'Reorder Two' });
    await two.focus();
    for (const key of ['ArrowUp', 'ArrowDown']) await page.keyboard.press(key);
    await expect(rows).toHaveText(['Two', 'Three', 'One', 'Four']);
    await expect(two).toBeFocused();
  });

  test.describe('a checklist taller than the Note', () => {
    const count = 30;
    const names = Array.from({ length: count }, (_, i) => `Item ${i + 1}`);

    test.beforeEach(async ({ page }) => {
      await startNote(page, 'Checklist');
      await page.locator('.tiptap').click();
      await page.keyboard.type(names.join('\n'));
      await page.getByRole('textbox', { name: 'Title' }).fill('Long');
    });

    test('a row held at the bottom edge scrolls the Note and lands below the fold', async ({
      page,
    }) => {
      const note = page.getByRole('dialog');
      const rows = page.locator('.tiptap ul[data-type="taskList"] > li');
      await expect(rows).toHaveCount(count);
      await note.evaluate((el) => {
        el.scrollTop = 0;
      });
      const noteBox = await note.boundingBox();
      const first = rows.nth(0);
      await first.hover();
      const gripBox = await first.getByRole('button', { name: 'Reorder Item 1' }).boundingBox();
      if (!noteBox || !gripBox) throw new Error('not laid out');
      const x = gripBox.x + gripBox.width / 2;
      const scrollTop = () => note.evaluate((el) => el.scrollTop);
      const scrollEnd = await note.evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(scrollEnd).toBeGreaterThan(0);

      await page.mouse.move(x, gripBox.y + gripBox.height / 2);
      await page.mouse.down();
      // On a phone the bottom edge is under the pinned toolbar: held there, the Note still scrolls.
      await page.mouse.move(x, noteBox.y + noteBox.height - 2, { steps: 8 });
      // `scrollHeight` is rounded, so the end the browser allows may be a fraction short of it.
      await expect.poll(scrollTop).toBeGreaterThanOrEqual(scrollEnd - 1);
      await page.mouse.up();

      await expect(rows).toHaveText([...names.slice(1), 'Item 1']);
    });

    test('a row held at the top edge scrolls the Note back and lands first', async ({ page }) => {
      const note = page.getByRole('dialog');
      const rows = page.locator('.tiptap ul[data-type="taskList"] > li');
      await expect(rows).toHaveCount(count);
      await note.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      const noteBox = await note.boundingBox();
      const last = rows.nth(count - 1);
      await last.hover();
      const gripBox = await last.getByRole('button', { name: 'Reorder Item 30' }).boundingBox();
      if (!noteBox || !gripBox) throw new Error('not laid out');
      const x = gripBox.x + gripBox.width / 2;

      await page.mouse.move(x, gripBox.y + gripBox.height / 2);
      await page.mouse.down();
      // Into the sheet's top padding, past the edge, where a phone's status bar sits.
      await page.mouse.move(x, noteBox.y + 2, { steps: 8 });
      await expect.poll(() => note.evaluate((el) => el.scrollTop)).toBe(0);
      await page.mouse.up();

      await expect(rows).toHaveText(['Item 30', ...names.slice(0, -1)]);
    });

    test('Escape cancels a drag and leaves the Note open', async ({ page }) => {
      const rows = page.locator('.tiptap ul[data-type="taskList"] > li');
      const first = rows.nth(0);
      await first.hover();
      const gripBox = await first.getByRole('button', { name: 'Reorder Item 1' }).boundingBox();
      const thirdBox = await rows.nth(2).boundingBox();
      if (!gripBox || !thirdBox) throw new Error('not laid out');
      const x = gripBox.x + gripBox.width / 2;

      await page.mouse.move(x, gripBox.y + gripBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(x, thirdBox.y + thirdBox.height, { steps: 4 });
      await expect(first).toHaveClass(/task-item-dragging/);
      await page.keyboard.press('Escape');
      await expect(first).not.toHaveClass(/task-item-dragging/);
      await page.mouse.up();

      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(rows).toHaveText(names);
    });
  });

  test('a long press on a card row opens the note', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'press-and-hold is a touch gesture');
    await newTextNote(page, 'Held');
    // Turn the note into a checklist so it has a row. Opened from its title:
    // the card's centre is its foot rail on a title-only card at this width.
    await page.getByRole('heading', { name: 'Held' }).click();
    await page.locator('.tiptap').click();
    await page.keyboard.press('Control+Shift+9');
    await page.keyboard.type('Item');
    await closeNote(page);

    const row = card(page, 'Held').locator('li[data-type="taskItem"]');
    const box = await row.boundingBox();
    if (!box) throw new Error('row not laid out');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await page.waitForTimeout(600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(row.locator('..').locator('li[data-checked="true"]')).toHaveCount(0);
  });
});
