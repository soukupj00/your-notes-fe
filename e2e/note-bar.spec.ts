import { expect, type Locator, type Page, test } from '@playwright/test';
import { signedInServer, skipTour, startNote } from './helpers';

async function makeLabels(page: Page, names: string[]) {
  await page.goto('/labels');
  for (const name of names) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
}

/** A Note long enough to scroll on a phone, with the caret left at its end. */
async function longNote(page: Page) {
  await page.goto('/');
  await startNote(page, 'Note');
  await page.locator('.ProseMirror').click();
  for (let line = 1; line <= 30; line++) {
    await page.keyboard.type(`Line ${line}`);
    await page.keyboard.press('Enter');
  }
}

// Rounded: at the Note's end the pills and the dock meet on a fractional pixel.
const dockTop = async (page: Page) =>
  Math.round((await page.locator('[data-slot="editor-dock"]').boundingBox())?.y ?? Number.NaN);
const bottomOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  return Math.round(box ? box.y + box.height : Number.NaN);
};

test('labels scroll on one line above the controls, which keep their row', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  // Signed in, so Share is on the row too; 360px is the narrowest phone it must fit unscrolled.
  await signedInServer(page);
  if (isMobile) await page.setViewportSize({ width: 360, height: 740 });
  const names = ['Groceries', 'Work projects', 'Personal errands', 'Ideas', 'Receipts'];
  await makeLabels(page, names);
  await page.goto('/');
  await startNote(page, 'Note');
  const trigger = page.getByRole('button', { name: 'Label', exact: true });
  const bell = page.getByRole('button', { name: 'Add reminder' });
  const share = page.getByRole('button', { name: 'Share', exact: true });
  const row = page.locator('[data-slot="note-editor-bar"]');
  const middle = async (button: typeof bell) => {
    const box = await button.boundingBox();
    if (!box) throw new Error('no box');
    return box.y + box.height / 2;
  };
  // Retried: the bar is measured while the Note's dialog still settles.
  const expectOneRow = () =>
    expect(async () => {
      for (const control of [bell, share]) {
        expect(Math.abs((await middle(trigger)) - (await middle(control)))).toBeLessThan(2);
      }
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }).toPass({ timeout: 2000 });
  await expectOneRow();
  const bellBefore = await bell.boundingBox();

  await trigger.click();
  const popover = page.locator('[data-radix-popper-content-wrapper]');
  for (const name of names) await popover.getByText(name).click();
  await page.keyboard.press('Escape');

  const pills = page.getByRole('button', { name: /^Remove label / });
  await expect(pills).toHaveCount(names.length);
  const rows = new Set(
    await pills.evaluateAll((all) => all.map((x) => x.getBoundingClientRect().y))
  );
  expect(rows.size).toBe(1);
  await expectOneRow();
  expect((await bell.boundingBox())?.x).toBeCloseTo(bellBefore?.x ?? Number.NaN, 0);
});

test('on a phone the note bar rides with the format toolbar above the keyboard', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'only the phone sheet pins its bottom chrome');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await longNote(page);

  const viewport = page.viewportSize();
  if (!viewport) throw new Error('no viewport');
  const toolbar = page.getByTestId('editor-toolbar');
  const controls = [
    page.getByRole('button', { name: 'Label', exact: true }),
    page.getByRole('button', { name: 'Add reminder' }),
  ];
  const layout = async () => {
    const bar = await toolbar.boundingBox();
    if (!bar) throw new Error('no toolbar');
    const gaps = await Promise.all(
      controls.map(async (control) => {
        const box = await control.boundingBox();
        return box ? bar.y - (box.y + box.height) : Number.NaN;
      })
    );
    return { bottom: bar.y + bar.height, aboveToolbar: gaps.every((gap) => gap >= 0 && gap < 16) };
  };

  await page.getByRole('dialog').evaluate((sheet) => sheet.scrollTo({ top: 0 }));
  await expect.poll(async () => (await layout()).aboveToolbar).toBe(true);
  const resting = (await layout()).bottom;
  expect(resting).toBeLessThanOrEqual(viewport.height);

  // Sticky offsets settle a frame after the variable changes, hence the poll.
  await page
    .locator(':root')
    .evaluate((root) => root.style.setProperty('--keyboard-inset', '300px'));
  await expect.poll(layout).toEqual({ bottom: resting - 300, aboveToolbar: true });
});

test('typing on a phone keeps the caret clear of the pinned bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only the phone sheet pins its bottom chrome');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await longNote(page);
  await page.getByText('Line 5', { exact: true }).click();
  await page.keyboard.press('End');
  for (let line = 1; line <= 25; line++) await page.keyboard.press('Enter');
  await page.keyboard.type('Here');

  expect(await bottomOf(page.getByText('Here', { exact: true }))).toBeLessThanOrEqual(
    await dockTop(page)
  );
});

test('a label picked from the pinned trigger is shown, though its line is not pinned', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'only the phone sheet pins its bottom chrome');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await makeLabels(page, ['Groceries']);
  await longNote(page);
  const sheet = page.getByRole('dialog').filter({ has: page.locator('.ProseMirror') });
  await sheet.evaluate((el) => el.scrollTo({ top: 0 }));

  await page.getByRole('button', { name: 'Label', exact: true }).click();
  await page.locator('[data-radix-popper-content-wrapper]').getByText('Groceries').click();
  await page.keyboard.press('Escape');

  const pills = page.locator('[data-slot="note-tag-pills"]');
  const pill = pills.getByRole('listitem');
  await expect(pill).toBeInViewport({ ratio: 1 });
  expect(await bottomOf(pill)).toBeLessThanOrEqual(await dockTop(page));

  await sheet.evaluate((el) => el.scrollTo({ top: 0 }));
  await expect(pills).not.toBeInViewport();
  await expect(page.getByRole('button', { name: 'Label', exact: true })).toBeInViewport();
});

test('Tab from the Body onto a pill stops clear of the pinned dock', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only the phone sheet pins its bottom chrome');
  await page.setViewportSize({ width: 360, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await makeLabels(page, ['Groceries']);
  await longNote(page);
  await page.getByRole('button', { name: 'Label', exact: true }).click();
  await page.locator('[data-radix-popper-content-wrapper]').getByText('Groceries').click();
  await page.keyboard.press('Escape');
  const pill = page.getByRole('button', { name: 'Remove label Groceries' });
  await pill.waitFor();
  // The pills behind the dock, on screen: a browser sees them as visible unless told otherwise.
  await page
    .getByRole('dialog')
    .filter({ has: page.locator('.ProseMirror') })
    .evaluate((el) => el.scrollTo({ top: el.scrollHeight - el.clientHeight - 60 }));

  await page.locator('.ProseMirror').focus();
  await page.keyboard.press('Tab');

  await expect(pill).toBeFocused();
  expect(await bottomOf(pill)).toBeLessThanOrEqual(await dockTop(page));
});

test('with more labels than fit, the picker keeps its filter field and scrolls the list', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'only a phone leaves the picker this little room');
  await skipTour(page);
  await makeLabels(page, ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']);
  await page.goto('/');
  await startNote(page, 'Note');
  // The height a phone has left above its keyboard.
  await page.setViewportSize({ width: 360, height: 300 });

  await page.getByRole('button', { name: 'Label', exact: true }).click();
  const picker = page.locator('[data-radix-popper-content-wrapper]');
  await picker.getByRole('dialog').evaluate((el) => el.scrollTo({ top: el.scrollHeight }));

  await expect(picker.getByRole('textbox', { name: 'Filter labels' })).toBeInViewport({ ratio: 1 });
  await picker.getByText('Eight').scrollIntoViewIfNeeded();
  await expect(picker.getByText('Eight')).toBeInViewport({ ratio: 1 });
  await expect(picker.getByRole('textbox', { name: 'Filter labels' })).toBeInViewport({ ratio: 1 });
});
