import { expect, type Page, test } from '@playwright/test';
import { card, closeNote, drawText, newTextNote, PICTURE, skipTour, startNote } from './helpers';

const history = (page: Page) => {
  const dialog = page.getByRole('dialog');
  return {
    body: dialog.getByRole('textbox', { name: 'Note' }),
    undo: dialog.getByRole('button', { name: 'Undo', exact: true }),
    redo: dialog.getByRole('button', { name: 'Redo', exact: true }),
  };
};

async function expectNothingToUndo(page: Page) {
  const { undo, redo } = history(page);
  await expect(undo).toHaveAttribute('aria-disabled', 'true');
  await expect(redo).toHaveAttribute('aria-disabled', 'true');
}

async function reopen(page: Page, title: string) {
  await card(page, title).getByRole('heading', { name: title }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await skipTour(page);
  await page.goto('/');
});

test('a reopened Note has nothing to undo, so Undo cannot erase its Body', async ({ page }) => {
  await newTextNote(page, 'Kept title', 'Body typed by hand.');
  await reopen(page, 'Kept title');
  const { body, undo } = history(page);
  await expect(body).toHaveText('Body typed by hand.');
  await expectNothingToUndo(page);

  await body.focus();
  await page.keyboard.press('ControlOrMeta+z');
  // Forced: Playwright waits for an `aria-disabled` button to enable, and a user can still press it.
  await undo.click({ force: true });
  await expect(body).toHaveText('Body typed by hand.');

  await closeNote(page);
  await page.reload();
  await expect(card(page, 'Kept title')).toContainText('Body typed by hand.');
});

test('Undo takes back what was typed since the open, and no further', async ({ page }) => {
  await newTextNote(page, 'Kept title', 'Body typed by hand.');
  await reopen(page, 'Kept title');
  const { body, undo, redo } = history(page);
  await body.focus();
  await page.keyboard.press('End');
  await page.keyboard.type(' And more.');
  await expect(undo).not.toHaveAttribute('aria-disabled', 'true');

  await undo.click();
  await expect(body).toHaveText('Body typed by hand.');
  await expect(undo).toHaveAttribute('aria-disabled', 'true');
  await redo.click();
  await expect(body).toHaveText('Body typed by hand. And more.');
});

test('a new Note opens with nothing to undo', async ({ page }) => {
  await startNote(page, 'Note');
  await expectNothingToUndo(page);
});

const kinds: {
  kind: string;
  make: (page: Page) => Promise<void>;
  shown: (page: Page) => Promise<void>;
}[] = [
  {
    kind: 'a Checklist',
    make: async (page) => {
      await startNote(page, 'Checklist');
      await history(page).body.click();
      await page.keyboard.type('Milk');
    },
    shown: (page) =>
      expect(page.getByRole('dialog').getByRole('checkbox', { name: 'Milk' })).toBeVisible(),
  },
  {
    kind: 'a picture',
    make: async (page) => {
      const chooser = page.waitForEvent('filechooser');
      await startNote(page, 'Image');
      await (await chooser).setFiles(PICTURE);
      await expect(page.getByRole('dialog').locator('img')).toHaveCount(1);
    },
    shown: (page) => expect(page.getByRole('dialog').locator('img')).toHaveCount(1),
  },
  {
    kind: 'a Drawing',
    make: (page) => drawText(page, 'Hi'),
    shown: (page) => expect(page.getByRole('button', { name: 'Edit drawing' })).toBeVisible(),
  },
];

for (const { kind, make, shown } of kinds) {
  test(`a reopened Note holding ${kind} has nothing to undo`, async ({ page }) => {
    await make(page);
    await page.getByRole('textbox', { name: 'Title' }).fill('Kept title');
    await closeNote(page);

    await reopen(page, 'Kept title');
    await shown(page);
    await expectNothingToUndo(page);
    await history(page).body.focus();
    await page.keyboard.press('ControlOrMeta+z');
    await shown(page);
  });
}
