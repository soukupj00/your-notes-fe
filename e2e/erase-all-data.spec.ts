import { type Browser, expect, type Page, test } from '@playwright/test';
import { closeNote, PICTURE, startNote } from './helpers';

const welcome = (page: Page) => page.getByTestId('welcome');

async function dismissWelcome(page: Page) {
  await welcome(page).getByRole('button', { name: 'Got it' }).click();
  await expect(welcome(page)).toBeHidden();
}

/** Every row the Local Store holds, per table, read straight from IndexedDB. */
function storedRows(page: Page) {
  return page.evaluate<Record<string, number>>(`new Promise((resolve, reject) => {
    const open = indexedDB.open('NotesDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const names = [...db.objectStoreNames];
      const tx = db.transaction(names);
      const counts = {};
      for (const name of names) {
        tx.objectStore(name).count().onsuccess = (event) => { counts[name] = event.target.result; };
      }
      tx.oncomplete = () => { db.close(); resolve(counts); };
    };
  })`);
}

/** What the app keeps in web storage, values included, but without the stamped times. */
function webStorage(page: Page) {
  return page.evaluate<{ local: string[]; session: string[] }>(`({
    local: Object.keys(localStorage).sort().map((key) =>
      key + '=' + localStorage.getItem(key).replace(/"\\d{4}-[^"]+Z"/g, '"<time>"')),
    session: Object.keys(sessionStorage).sort(),
  })`);
}

/** What a never-used browser holds once the Welcome is dismissed. */
async function freshInstallStorage(browser: Browser) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto('/');
    await dismissWelcome(page);
    await expect(page.getByText('No notes yet')).toBeVisible();
    return await webStorage(page);
  } finally {
    await context.close();
  }
}

test('deleting all data leaves the Device as a first launch finds it', async ({
  page,
  browser,
}) => {
  // A phone's way: no save picker, so the Backup is a download nobody can confirm landed.
  await page.addInitScript('delete window.showSaveFilePicker;');
  await page.goto('/');
  await dismissWelcome(page);

  await page.goto('/labels');
  await page.getByRole('textbox', { name: 'Label name' }).fill('Groceries');
  await page.getByRole('button', { name: 'Create label' }).click();
  await expect(page.getByRole('textbox', { name: 'Rename label Groceries' })).toBeVisible();
  await page.goto('/');
  const chooser = page.waitForEvent('filechooser');
  await startNote(page, 'Image');
  await (await chooser).setFiles(PICTURE);
  await expect(page.getByRole('dialog').locator('img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Label', exact: true }).click();
  const picker = page.locator('[data-radix-popper-content-wrapper]');
  await picker.getByText('Groceries').click();
  await page.keyboard.press('Escape');
  await expect(picker.getByText('Groceries')).toBeHidden();
  await closeNote(page);
  // A hardware key is remembered for the session (ADR 0028), in sessionStorage.
  await page.keyboard.press('Tab');
  await expect.poll(() => page.evaluate(`sessionStorage.length`)).toBe(1);

  await page.goto('/settings/general');
  await page.getByRole('radiogroup', { name: 'Theme' }).getByText('Light').click();
  await page.getByRole('radiogroup', { name: 'Density' }).getByText('Compact').click();
  await expect(page.locator('html')).toHaveClass(/\blight\b/);
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');

  await page.goto('/settings/data');
  await page.getByRole('button', { name: 'Delete all data' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete all data?' });
  await expect(dialog.getByRole('checkbox', { name: /Save a backup/ })).toBeChecked();
  const backup = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Delete everything' }).click();
  expect(await (await backup).failure()).toBeNull();
  await expect(dialog).toContainText('Check that the file was saved before you delete.');
  await expect(dialog.getByRole('checkbox', { name: /Save a backup/ })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Delete everything' }).click();

  await expect(welcome(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await dismissWelcome(page);
  await expect(page.getByText('No notes yet')).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.locator('html')).toHaveAttribute('data-density', 'comfortable');
  expect(Object.values(await storedRows(page)).every((count) => count === 0)).toBe(true);
  expect(await webStorage(page)).toEqual(await freshInstallStorage(browser));
});
