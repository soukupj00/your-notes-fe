import { expect, test } from '@playwright/test';
import { card, skipTour } from './helpers';

const ERRANDS = { id: 'label-page-errands', name: 'Errands' };
const HOME = { id: 'label-page-home', name: 'Home' };

/** Two Notes under Errands, one also under Home. A string: `tsconfig.node.json` has no DOM lib. */
const seed = `new Promise((resolve, reject) => {
  const open = indexedDB.open('NotesDB');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction(['notes', 'tags', 'noteTags'], 'readwrite');
    const now = new Date().toISOString();
    for (const tag of [${JSON.stringify(ERRANDS)}, ${JSON.stringify(HOME)}]) {
      tx.objectStore('tags').put({ ...tag, createdAt: now, updatedAt: now });
    }
    const notes = [['Milk', ['${ERRANDS.id}']], ['Big shop', ['${ERRANDS.id}', '${HOME.id}']]];
    for (const [header, tagIds] of notes) {
      const id = crypto.randomUUID();
      tx.objectStore('notes').put({ id, header, body: '', state: 'active', createdAt: now, updatedAt: now });
      for (const tagId of tagIds) {
        tx.objectStore('noteTags').put({ noteId: id, tagId, createdAt: now, updatedAt: now });
      }
    }
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})`;

test("a label's page leaves that label off its Cards, and the Feed still shows it", async ({
  page,
}) => {
  await skipTour(page);
  await page.goto('/');
  // The empty Feed has been read, so the database exists with its stores (see phone-header).
  await expect(page.getByText('No notes yet')).toBeVisible();
  await page.evaluate(seed);

  await page.goto(`/tag/${ERRANDS.id}`);
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('article').getByText(ERRANDS.name, { exact: true })).toHaveCount(0);
  await expect(card(page, 'Big shop').getByText(HOME.name, { exact: true })).toBeVisible();
  await expect(card(page, 'Milk')).toBeVisible();
  await expect(card(page, 'Milk').getByRole('list')).toHaveCount(0);

  await page.goto('/');
  await expect(page.getByRole('article').getByText(ERRANDS.name, { exact: true })).toHaveCount(2);
});
