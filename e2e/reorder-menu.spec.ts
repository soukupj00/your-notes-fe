import { expect, type Page, test } from '@playwright/test';
import { startNote } from './helpers.ts';

const seen = '2026-01-01T00:00:00.000Z';
const family = (id: string, members: string[]) => ({
  id,
  on: true,
  collapsed: false,
  members: members.map((member) => ({ id: member, on: true })),
});

/** Each status text as it is written, and whether `aria-hidden` covered it at that moment. */
async function recordWhatIsSaid(page: Page) {
  await page.evaluate(`window.__said = [];
    new MutationObserver(() => {
      for (const status of document.querySelectorAll('[data-slot="sortable-status"]')) {
        const words = status.textContent;
        if (!words || window.__said.at(-1)?.words === words) continue;
        window.__said.push({ words, hidden: Boolean(status.closest('[aria-hidden="true"]')) });
      }
    }).observe(document.body, { attributes: true, childList: true, subtree: true, characterData: true });`);
}

test('a group moved by its handle in the editor sheet is said aloud and keeps focus', async ({
  page,
}) => {
  // The rest of the families are appended by the reconciliation.
  const toolbar = [family('history', ['undo', 'redo']), family('meta', ['customize'])];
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
  await page.getByRole('button', { name: 'Customise toolbar' }).click();

  const handles = page.getByRole('button', { name: /^Reorder / });
  const names = async () =>
    Promise.all((await handles.all()).map((handle) => handle.getAttribute('aria-label')));
  const before = await names();
  const at = before.indexOf('Reorder Toolbar');
  const handle = page.getByRole('button', { name: 'Reorder Toolbar' });
  await handle.click();
  await recordWhatIsSaid(page);
  await page.getByRole('menuitem', { name: 'Move up' }).click();

  await expect
    .poll(names)
    .toEqual([
      ...before.slice(0, at - 1),
      'Reorder Toolbar',
      before[at - 1],
      ...before.slice(at + 1),
    ]);
  const words = `Toolbar moved to position ${at}.`;
  await expect(page.getByRole('status').filter({ hasText: words })).toBeAttached();
  // Written under the closing menu's or the sheet's `aria-hidden`, the words are never heard.
  expect(await page.evaluate('window.__said')).toEqual([{ words, hidden: false }]);
  await expect(handle).toBeFocused();
});
