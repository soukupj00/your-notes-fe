import { expect, type Locator, type Page, test } from '@playwright/test';
import { skipTour, startNote } from './helpers';

/** DESIGN.md's 44px Touch Rule, on the phone project, whose pointer is coarse. */

const FLOOR = 44;
/** Inside a popover a 44px field measured 43.99997: sub-pixel rounding, not a short field. */
const SUBPIXEL = 0.01;
const REACH = FLOOR / 2 - 1;

/** Retried: a popover's first frame is scaled, even with its entrance cut short. */
async function expectFloor(controls: Locator, sides: ('width' | 'height')[]) {
  await controls.first().waitFor();
  for (const control of await controls.all()) {
    const name = await control.getAttribute('aria-label');
    await expect(async () => {
      const box = await control.boundingBox();
      for (const side of sides)
        expect(box?.[side], `${name} ${side}`).toBeGreaterThanOrEqual(FLOOR - SUBPIXEL);
    }).toPass({ timeout: 2000 });
  }
}

const expectGrown = (controls: Locator) => expectFloor(controls, ['width', 'height']);
const expectTall = (controls: Locator) => expectFloor(controls, ['height']);

/** Whether a tap at the page point `x`, `y` lands on `control`. */
async function lands(control: Locator, x: number, y: number) {
  return control.evaluate(
    (element, [px, py]) => {
      const target = element.ownerDocument.elementFromPoint(px, py);
      return target !== null && element.contains(target);
    },
    [x, y]
  );
}

/** Which of `points`, as offsets from the control's centre, a tap lands on the control at. */
async function expectLandsAt(controls: Locator, points: number[][]) {
  await controls.first().waitFor();
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    if (!box) throw new Error('no box');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    for (const [dx, dy] of points) {
      const name = `${await control.getAttribute('aria-label')} at ${dx},${dy}`;
      expect(await lands(control, x + dx, y + dy), name).toBe(true);
    }
  }
}

/**
 * A control on the dense toolbar keeps its drawn 32px; its hit box is 44px tall, and no
 * neighbour's reaches over its edges (DESIGN.md, Touch Rule). Left to right, so a control scrolled
 * into view never lands under the pinned family.
 */
async function expectSlots(controls: Locator) {
  await controls.first().waitFor();
  for (const control of await controls.all()) {
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    if (!box) throw new Error('no box');
    const name = await control.getAttribute('aria-label');
    expect(box.height, `${name} drawn`).toBeCloseTo(32, 0);
    // A disabled control takes no pointer at all, its hit box included.
    if (await control.isDisabled()) continue;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    for (const [px, py] of [
      [x, y - REACH],
      [x, y + REACH],
      [box.x + 1, y],
      [box.x + box.width - 1, y],
    ]) {
      expect(await lands(control, px, py), `${name} at ${px - x},${py - y}`).toBe(true);
    }
  }
}

/** A `.touch-reach` hit box: a tap 21px from the control's centre, any way, still lands on it. */
const expectReached = (controls: Locator) =>
  expectLandsAt(controls, [
    [-REACH, -REACH],
    [REACH, -REACH],
    [-REACH, REACH],
    [REACH, REACH],
  ]);

/** Every Toolbar Item on and every family but `collapsed` expanded, the registry's ids written out. */
async function everythingOnTheBar(page: Page, collapsed: string[] = []) {
  const families = {
    history: ['undo', 'redo'],
    style: ['h1', 'h2', 'h3'],
    font: ['font-family', 'font-size'],
    format: ['bold', 'italic', 'underline', 'strike', 'code', 'clear'],
    colour: ['text-color', 'highlight'],
    list: ['bullet-list', 'ordered-list', 'task-list'],
    align: ['align-left', 'align-center', 'align-right'],
    block: ['blockquote', 'code-block', 'divider', 'math'],
    media: ['link', 'image', 'audio', 'video', 'file', 'drawing'],
    meta: ['customize'],
  };
  const compact = Object.entries(families).map(([id, members]) => ({
    id,
    on: true,
    collapsed: collapsed.includes(id),
    members: members.map((member) => ({ id: member, on: true })),
  }));
  const seen = '2026-01-01T00:00:00.000Z';
  const preferences = {
    version: 2,
    onboardingSeenAt: seen,
    welcomeSeenAt: seen,
    toolbar: { compact },
  };
  await page.addInitScript(
    `localStorage.setItem('preferences', ${JSON.stringify(JSON.stringify(preferences))});`
  );
  await page.reload();
}

async function voiceAndFileNote(page: Page) {
  await page.context().grantPermissions(['microphone']);
  await startNote(page, 'Note');
  const insert = page.getByTestId('editor-toolbar').getByRole('button', { name: 'Insert' });
  await insert.click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Attach file' }).click();
  await (await chooser).setFiles({
    name: 'notes.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
  });
  await expect(page.getByRole('dialog').getByText('notes.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Record audio' }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: /^Play / })).toBeEnabled();
}

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the floor is for a coarse pointer');
  await skipTour(page);
  await page.goto('/');
});

test('the audio player is reached by a fingertip', async ({ page }) => {
  await voiceAndFileNote(page);

  await expectTall(page.getByRole('slider', { name: /^Seek / }));
  await expectGrown(page.getByRole('button', { name: /^Play / }));
  await expectGrown(page.getByRole('link', { name: 'Open notes.pdf' }));
  // Delete keeps its drawn disc, which DESIGN.md shapes over media; only its reach grows.
  await expectReached(page.getByRole('button', { name: /^Delete / }));
});

test('the toolbar stays dense, its controls reached by their slots', async ({ page }) => {
  await startNote(page, 'Note');
  const bar = page.getByTestId('editor-toolbar');
  await expectSlots(bar.getByRole('button'));

  // Packed from the left, so undo lines up with the Back arrow and the title above it.
  const undo = bar.getByRole('button', { name: 'Undo' });
  const [undoIcon, backIcon] = await Promise.all([
    undo.locator('svg').boundingBox(),
    page.getByRole('button', { name: 'Back' }).locator('svg').boundingBox(),
  ]);
  expect(undoIcon?.x).toBeCloseTo(backIcon?.x ?? Number.NaN, 0);

  await page.getByRole('button', { name: 'Back' }).click();
  await everythingOnTheBar(page);
  await startNote(page, 'Note');
  await expectSlots(bar.getByRole('button').or(bar.getByRole('combobox')));

  // The bordered font selects sit further apart, and a tap between them still lands on one.
  const [family, size] = await bar.getByRole('combobox').all();
  await family.scrollIntoViewIfNeeded();
  const [left, right] = await Promise.all([family.boundingBox(), size.boundingBox()]);
  if (!left || !right) throw new Error('no box');
  const end = left.x + left.width;
  const middle = left.y + left.height / 2;
  expect(right.x - end).toBeCloseTo(6, 0);
  expect(await lands(family, end + 1.5, middle)).toBe(true);
  expect(await lands(size, right.x - 1.5, middle)).toBe(true);

  // A tablet keeps the compact bar on a coarse pointer, without the phone's padding around it.
  await page.getByRole('button', { name: 'Back' }).click();
  await page.setViewportSize({ width: 768, height: 1024 });
  await startNote(page, 'Note');
  await expect(bar).toHaveAttribute('data-width-class', 'compact');
  await expectSlots(bar.getByRole('button').or(bar.getByRole('combobox')));
});

test("a link's bubble keeps the floor: it is not the dense bar", async ({ page }) => {
  await startNote(page, 'Note');
  await page.locator('.tiptap').click();
  await page.keyboard.type('https://example.com ');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expectGrown(page.getByRole('button', { name: 'Remove link' }));
});

test('every form field is fingertip-tall', async ({ page }) => {
  await page.addInitScript('delete window.showSaveFilePicker;');
  await page.goto('/labels');
  await page.getByRole('textbox', { name: 'Label name' }).fill('Groceries');
  await page.getByRole('button', { name: 'Create label' }).click();
  await expectTall(page.getByRole('textbox', { name: /^(Label name|Rename label .*)$/ }));

  await page.goto('/');
  await startNote(page, 'Note');
  await page.getByRole('button', { name: 'Label', exact: true }).click();
  const popover = page.locator('[data-radix-popper-content-wrapper]');
  await expectTall(popover.getByRole('textbox', { name: 'Filter labels' }));
  await expectTall(popover.locator('label'));
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Add reminder' }).click();
  await expectTall(popover.locator('input, select'));
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Back' }).click();
  await everythingOnTheBar(page, ['font']);
  await startNote(page, 'Note');
  await page.getByTestId('editor-toolbar').getByRole('button', { name: 'Font' }).click();
  // In the family's menu the selects are rows, not the dense bar's slots.
  await expectTall(popover.getByRole('combobox'));
  await page.keyboard.press('Escape');

  await page.goto('/settings/general');
  await expectTall(page.getByRole('combobox'));

  await page.goto('/settings/data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByLabel('Import a backup').setInputFiles(await (await download).path());
  const dialog = page.getByRole('dialog', { name: 'Import this backup?' });
  await expectTall(dialog.locator('label'));
});

// The halo is 44px wide but only line-tall (DESIGN.md), so what is checked is its width, and that
// a tap anywhere on the visible disc is its own.
test('a label pill is removed by a fingertip', async ({ page }) => {
  await page.goto('/labels');
  const names = ['Groceries', 'Work projects', 'Personal errands', 'Ideas'];
  for (const name of names) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
  await page.goto('/');
  await startNote(page, 'Note');
  await page.getByRole('button', { name: 'Label', exact: true }).click();
  const popover = page.locator('[data-radix-popper-content-wrapper]');
  for (const name of names) await popover.getByText(name).click();
  await page.keyboard.press('Escape');

  const remove = page.getByRole('button', { name: /^Remove label / });
  await expect(remove).toHaveCount(names.length);
  await expectLandsAt(remove, [
    [-REACH, 0],
    [REACH, 0],
    [0, -9],
    [0, 9],
  ]);
  // A tap on a pill's own first pixel is never the ✕ of the pill before it.
  const pills = page.locator('[data-slot="note-tag-pills"] li');
  await expect(pills).toHaveCount(names.length);
  for (const pill of (await pills.all()).slice(1)) {
    const box = await pill.boundingBox();
    if (!box) throw new Error('no box');
    const taker = await pill.evaluate(
      (element, [px, py]) =>
        element.ownerDocument.elementFromPoint(px, py)?.closest('button')?.ariaLabel ?? null,
      [box.x + 1, box.y + box.height / 2]
    );
    expect(taker).toBeNull();
  }
});

// The disc sits on the toast's top-left corner, 19px from the screen's edge, so its halo's left
// half is partly off screen; the rest is checked.
test("a toast's close button is reached by a fingertip", async ({ page }) => {
  await page.goto('/labels');
  await page.getByRole('textbox', { name: 'Label name' }).fill('Alpha');
  await page.getByRole('button', { name: 'Create label' }).click();
  await page.getByRole('button', { name: 'Arrange labels' }).click();
  await page.getByRole('menuitem', { name: 'Z to A' }).click();

  await expectLandsAt(page.getByRole('button', { name: 'Close notification' }), [
    [REACH, -REACH],
    [REACH, REACH],
    [0, -REACH],
    [0, REACH],
  ]);
});

test('the text and highlight swatches are fingertip-sized', async ({ page }) => {
  await everythingOnTheBar(page);
  await startNote(page, 'Note');

  for (const picker of ['Text color', 'Highlight']) {
    await page.getByTestId('editor-toolbar').getByRole('button', { name: picker }).click();
    const popover = page.locator('[data-radix-popper-content-wrapper]');
    // The tap on the second trigger closes the first popover a frame later.
    await expect(popover).toHaveCount(1);
    await expectGrown(popover.locator('button[aria-pressed]'));
  }
});
