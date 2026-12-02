import { expect, type Locator, type Page, test } from '@playwright/test';
import { card, closeNote, skipTour, startNote } from './helpers.ts';

/**
 * Tabs from the Card's open button until focus leaves its body, and returns what took focus on
 * the way with the body's `scrollTop` at each stop.
 */
async function tabThroughBody(page: Page, target: Locator) {
  await target.locator('[data-slot="note-card-open"]').focus();
  const body = target.locator('.note-card-body');
  const stops: { name: string; scrollTop: number; inBody: boolean }[] = [];
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press('Tab');
    stops.push(
      await body.evaluate((el) => {
        const active = el.ownerDocument.activeElement;
        return {
          name: active?.getAttribute('aria-label') ?? active?.textContent?.trim() ?? '',
          scrollTop: el.scrollTop,
          inBody: el.contains(active),
        };
      })
    );
    if (!stops.at(-1)?.inBody && stops.some((s) => s.inBody)) break;
  }
  return stops;
}

/** Whether the element's box ends inside the body's capped box. */
function fitsTheCap(element: Locator) {
  return element.evaluate((el) => {
    const body = el.closest('.note-card-body');
    if (!body) throw new Error('not in a Card body');
    return el.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1;
  });
}

test.describe('a capped Card body', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  test('Tab skips the checklist rows the cap hides, and the body never scrolls', async ({
    page,
  }) => {
    await startNote(page, 'Checklist');
    await page.locator('.tiptap').click();
    for (let item = 1; item <= 10; item++) {
      if (item > 1) await page.keyboard.press('Enter');
      await page.keyboard.type(`Item ${item}`);
    }
    // Ticked with Sinking on (the default): the first two rows in the DOM are drawn last.
    const editorBoxes = page.locator('.tiptap ul[data-type="taskList"] > li input');
    await editorBoxes.nth(0).click();
    await editorBoxes.nth(1).click();
    await page.getByRole('textbox', { name: 'Title' }).fill('Long list');
    await closeNote(page);

    const longList = card(page, 'Long list');
    const rows = longList.locator('li[data-type="taskItem"]');
    await expect(rows).toHaveCount(10);
    const shown: string[] = [];
    for (const row of await rows.all()) {
      if (await fitsTheCap(row)) shown.push((await row.textContent())?.trim() ?? '');
    }
    expect(shown.length).toBeGreaterThan(0);
    expect(shown).not.toContain('Item 1');
    expect(shown).not.toContain('Item 10');

    const stops = await tabThroughBody(page, longList);
    const boxes = stops.filter((s) => s.inBody).map((s) => s.name);
    expect(boxes).toEqual(shown);
    expect(stops.map((s) => s.scrollTop)).toEqual(stops.map(() => 0));
  });

  test('Tab skips a link and a code block the cap hides, and nothing scrolls the body', async ({
    page,
  }) => {
    await startNote(page, 'Note');
    await page.getByRole('textbox', { name: 'Title' }).fill('Links');
    await page.locator('.tiptap').click();
    // Autolinked on the space after each address.
    await page.keyboard.type('Top https://example.com/top ');
    for (let line = 2; line <= 9; line++) {
      await page.keyboard.press('Enter');
      await page.keyboard.type(`Line ${line}`);
    }
    await page.keyboard.press('Enter');
    await page.keyboard.type('Bottom https://example.com/bottom ');
    // A line too long for the Card makes the code block a scroller, which Chrome lets Tab reach.
    await page.keyboard.press('Enter');
    await page.keyboard.type('``` ');
    await page.keyboard.type(`const words = '${'word '.repeat(40)}';`);
    await closeNote(page);

    const links = card(page, 'Links');
    await expect(links.locator('.note-card-body a')).toHaveCount(2);
    await expect(links.locator('.note-card-body pre')).toHaveCount(1);
    const stops = await tabThroughBody(page, links);
    expect(stops.filter((s) => s.inBody).map((s) => s.name)).toEqual(['https://example.com/top']);
    expect(stops.map((s) => s.scrollTop)).toEqual(stops.map(() => 0));

    // What find in page does on a match past the cap.
    const body = links.locator('.note-card-body');
    await body.getByText('Line 9').evaluate((line) => line.scrollIntoView());
    expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
  });
});
