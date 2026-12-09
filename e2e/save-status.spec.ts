import { expect, type Page, test } from '@playwright/test';
import { card, newTextNote, signedInServer, skipTour, startNote } from './helpers';

const hal = (body: object) => ({
  contentType: 'application/hal+json',
  body: JSON.stringify(body),
});

/**
 * A signed-in server whose change feed is empty and which accepts every push, each held until
 * `release()`, so the state before the server answers can be seen.
 */
async function acceptingServer(page: Page) {
  await signedInServer(page);
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let rev = 0;
  const links = { self: { href: '/api/changes' }, changes: { href: '/api/changes' } };
  await page.route('**/api/stream', (route) => route.abort());
  await page.route('**/api/changes**', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.fulfill(
        hal({
          notes: [],
          tags: [],
          noteTags: [],
          tombstones: [],
          seq: rev,
          _links: {
            ...links,
            resume: { href: '/api/changes?after=0' },
            stream: { href: '/api/stream' },
          },
        })
      );
    }
    await released;
    const batch = route.request().postDataJSON();
    rev += 1;
    const outcomes = [
      ...batch.notes.map((row: { id: string }) => ({ kind: 'note', id: row.id })),
      ...batch.tags.map((row: { id: string }) => ({ kind: 'tag', id: row.id })),
      ...batch.noteTags.map((row: { noteId: string; tagId: string }) => ({
        kind: 'noteTag',
        id: `${row.noteId}:${row.tagId}`,
      })),
      ...batch.tombstones.map((row: { id: string; kind: string }) => ({
        kind: row.kind,
        id: row.id,
      })),
    ].map((outcome) => ({ ...outcome, status: 'accepted', rev }));
    return route.fulfill(hal({ outcomes, seq: rev, _links: links }));
  });
  return release;
}

/** The header's save status, at whichever width: the phone's app bar or the desktop corner. */
const saveStatus = (page: Page) => page.getByRole('dialog').getByTestId('save-status');

async function typeInBody(page: Page, text: string) {
  await page.getByRole('dialog').getByRole('textbox', { name: 'Note' }).click();
  await page.keyboard.type(text);
}

/** The tooltip a pointer finds on the status; a phone has no hover to find it with. */
async function expectTooltip(page: Page, isMobile: boolean, words: string) {
  if (isMobile) return;
  await saveStatus(page).hover();
  await expect(page.getByRole('tooltip')).toHaveText(words);
}

test.beforeEach(async ({ page }) => {
  await skipTour(page);
});

test('a Note opened and left untouched shows no save status', async ({ page }) => {
  await page.goto('/');
  await newTextNote(page, 'Kept title', 'Body');
  await card(page, 'Kept title').getByRole('heading', { name: 'Kept title' }).click();
  await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Note' })).toHaveText('Body');
  // Past the autosave's delay, so a save on open would have landed by now.
  await page.waitForTimeout(1_000);
  await expect(saveStatus(page)).toHaveCount(0);
});

test('without sync, an edit says Saved, which then fades, and shows no cloud', async ({ page }) => {
  await page.goto('/');
  await startNote(page, 'Note');
  await typeInBody(page, 'Kept here');

  await expect(saveStatus(page)).toHaveText('Saved');
  await expect(saveStatus(page).locator('svg')).toHaveCount(0);
  await expect(saveStatus(page)).toHaveCount(0);
});

test('a long title stays clear of the save status and the close X, which move nothing', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'below sm: the status and Back sit in their own bar above the title');
  await page.goto('/');
  await startNote(page, 'Note');
  const dialog = page.getByRole('dialog');
  const title = dialog.getByRole('textbox', { name: 'Title' });
  await title.fill('A title long enough to run the whole width of the dialog and further still');
  const textRight = () =>
    title.evaluate((input) => {
      const box = input.getBoundingClientRect();
      return (
        box.right -
        Number.parseFloat(
          input.ownerDocument.defaultView?.getComputedStyle(input).paddingRight ?? '0'
        )
      );
    });
  // Measured once the dialog's entrance has ended, or the zoom moves it.
  await dialog.evaluate((el) =>
    Promise.all(
      el.getAnimations().map((animation: { finished: Promise<unknown> }) => animation.finished)
    )
  );
  const before = await textRight();

  await typeInBody(page, 'Kept here');
  await expect(saveStatus(page)).toHaveText('Saved');
  const status = await saveStatus(page).boundingBox();
  const close = await dialog.getByRole('button', { name: 'Close' }).boundingBox();
  expect(before).toBeLessThanOrEqual(status?.x ?? 0);
  expect(before).toBeLessThanOrEqual(close?.x ?? 0);
  expect(await textRight()).toBe(before);
});

test('a Saved that faded does not come back when the width crosses the breakpoint', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await startNote(page, 'Note');
  await typeInBody(page, 'Kept here');
  await expect(saveStatus(page)).toHaveText('Saved');
  await expect(saveStatus(page)).toHaveCount(0);

  await page.setViewportSize(isMobile ? { width: 1024, height: 800 } : { width: 400, height: 800 });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(saveStatus(page)).toHaveCount(0);
});

test('with sync, an edit shows syncing until the server accepts it, then synced', async ({
  page,
  isMobile,
}) => {
  const release = await acceptingServer(page);
  await page.goto('/');
  await startNote(page, 'Note');
  await typeInBody(page, 'Off to the server');

  await expect(saveStatus(page).locator('svg.lucide-cloud-upload')).toBeVisible();
  await expectTooltip(page, isMobile, 'Saved on this device, syncing');

  release();
  await expect(saveStatus(page).locator('svg.lucide-cloud-check')).toBeVisible({
    timeout: 10_000,
  });
  await expectTooltip(page, isMobile, 'Saved and synced');
});

test('with sync, a server that does not answer shows the cloud off', async ({ page, isMobile }) => {
  await signedInServer(page);
  await page.goto('/');
  await startNote(page, 'Note');
  await typeInBody(page, 'Waiting for the server');

  await expect(saveStatus(page).locator('svg.lucide-cloud-off')).toBeVisible();
  await expectTooltip(page, isMobile, 'Saved on this device, will sync later');
});
