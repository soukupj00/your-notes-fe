import { expect, type Page, test } from '@playwright/test';
import { closeNote, startNote } from './helpers.ts';

const seen = '2026-01-01T00:00:00.000Z';
const family = (id: string, members: string[], on = true) => ({
  id,
  on,
  collapsed: false,
  members: members.map((member) => ({ id: member, on: true })),
});

/** Counts the toasts drawn while a dialog is in the page. A string: see `skipTour`. */
async function countToastsUnderDialogs(page: Page) {
  await page.evaluate(`window.__underDialog = 0;
    new MutationObserver((records) => {
      const drawn = records.some((record) =>
        [...record.addedNodes].some((node) => node instanceof Element &&
          (node.matches('[data-sonner-toast]') || node.querySelector('[data-sonner-toast]'))));
      if (drawn && document.querySelector('[role="dialog"]')) window.__underDialog++;
    }).observe(document.body, { childList: true, subtree: true });`);
  return () => page.evaluate('window.__underDialog');
}

// Under a modal a toast's button can be neither pressed nor reached (overlays-7).
test('the Undo of a toolbar reset in the editor sheet waits until the Note closes', async ({
  page,
}) => {
  const toolbar = [
    family('history', ['undo', 'redo']),
    family('meta', ['customize']),
    family('colour', [], false),
  ];
  const preferences = {
    version: 2,
    onboardingSeenAt: seen,
    welcomeSeenAt: seen,
    toolbar: { compact: toolbar, wide: toolbar },
  };
  await page.addInitScript(
    `localStorage.setItem('preferences', ${JSON.stringify(JSON.stringify(preferences))});`
  );
  await page.goto('/');
  await startNote(page, 'Note');
  const customise = page.getByRole('button', { name: 'Customise toolbar' });
  const sheet = page.getByRole('dialog', { name: 'Editor toolbar' });
  const colour = sheet.getByRole('switch', { name: 'Show the Colour group' });
  await customise.click();
  await expect(colour).not.toBeChecked();

  const toastsUnderDialogs = await countToastsUnderDialogs(page);
  await sheet.getByRole('button', { name: /^Everything/ }).click();
  await expect(colour).toBeChecked();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await closeNote(page);

  const toast = page.locator('[data-sonner-toast]', { hasText: 'Toolbar reset to Everything.' });
  await toast.getByRole('button', { name: 'Undo' }).click();
  expect(await toastsUnderDialogs()).toBe(0);
  await startNote(page, 'Note');
  await customise.click();
  await expect(colour).not.toBeChecked();
});
