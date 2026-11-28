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

async function voiceNote(page: Page) {
  await page.context().grantPermissions(['microphone']);
  await startNote(page, 'Note');
  await page.getByTestId('editor-toolbar').getByRole('button', { name: 'Insert' }).click();
  await page.getByRole('button', { name: 'Record audio' }).click();
  // The Insert menu is modal and stays open, so the recorder's Stop is hidden until it closes.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: /^Play / })).toBeEnabled();
}

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the floor is for a coarse pointer');
  await skipTour(page);
  await page.goto('/');
});

test('the audio player is reached by a fingertip', async ({ page }) => {
  await voiceNote(page);

  await expectTall(page.getByRole('slider', { name: /^Seek / }));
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
  for (const pill of (await page.locator('[data-slot="note-editor-bar"] li').all()).slice(1)) {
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
