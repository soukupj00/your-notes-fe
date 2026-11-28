import { expect, type Page, test } from '@playwright/test';
import { card, skipTour } from './helpers';

/**
 * A Card that leaves its view while it holds focus hands focus to the Card that followed it, else
 * the one before it, else the view's heading; otherwise focus falls to `body` after the exit fade.
 */

const STATE_OF = { '/': 'active', '/archive': 'archived', '/trash': 'trashed' } as const;

/**
 * Notes in the view at `path`, newest first, so it reads in the order given. A string, not a
 * function: `tsconfig.node.json` has no DOM lib (see `skipTour`).
 */
function seed(path: keyof typeof STATE_OF, titles: string[]) {
  const state = STATE_OF[path];
  return `new Promise((resolve, reject) => {
    const open = indexedDB.open('NotesDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(['notes'], 'readwrite');
      ${JSON.stringify(titles)}.forEach((header, i) => {
        const at = new Date(Date.now() - i * 60000).toISOString();
        tx.objectStore('notes').put({
          id: crypto.randomUUID(), header, body: '', state: '${state}',
          trashedAt: '${state}' === 'trashed' ? at : undefined, createdAt: at, updatedAt: at,
        });
      });
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  })`;
}

async function feedOf(page: Page, path: keyof typeof STATE_OF, titles: string[]) {
  await page.goto('/');
  // The empty Feed has been read, so the database exists with its stores (see `phone-header`).
  // `waitFor`, as in the helpers: a cold load under a busy dev server can outlast `expect`'s 5s.
  await page.getByText('No notes yet').waitFor();
  await page.evaluate(seed(path, titles));
  await page.goto(path);
  await card(page, titles[0]).waitFor();
}

function openButton(page: Page, title: string) {
  return card(page, title).locator('[data-slot="note-card-open"]');
}

const FROM_NOTE = 'Archive in its open Note';
const HEADING = { '/': 'Notes', '/archive': 'Archive', '/trash': 'Trash' } as const;

/** Moves the Card titled `title` by keyboard, from its rail or from its open Note's bar. */
async function moveByKeyboard(page: Page, title: string, how: string) {
  if (how === FROM_NOTE) {
    await openButton(page, title).focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: `Edit note: ${title}`, exact: true });
    await dialog.getByRole('button', { name: 'Archive' }).focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  } else {
    await card(page, title).getByRole('button', { name: how }).focus();
    await page.keyboard.press('Enter');
    if (how === 'Delete forever') {
      await page
        .getByRole('dialog', { name: 'Delete this note forever?' })
        .getByRole('button', { name: 'Delete forever' })
        .press('Enter');
    }
  }
  await expect(card(page, title)).toHaveCount(0);
}

test.beforeEach(async ({ page }) => skipTour(page));

const THREE = ['First', 'Second', 'Third'];
type Case = {
  path: keyof typeof STATE_OF;
  titles: string[];
  left: string;
  how: string;
  /** The Card that takes focus, or null for the view's heading. */
  lands: string | null;
};

const CASES: Case[] = [
  { path: '/', titles: THREE, left: 'Second', how: 'Archive', lands: 'Third' },
  { path: '/', titles: THREE, left: 'Second', how: 'Move to trash', lands: 'Third' },
  { path: '/archive', titles: THREE, left: 'Second', how: 'Restore', lands: 'Third' },
  { path: '/trash', titles: THREE, left: 'Second', how: 'Restore', lands: 'Third' },
  { path: '/trash', titles: THREE, left: 'Second', how: 'Delete forever', lands: 'Third' },
  { path: '/', titles: THREE, left: 'Second', how: FROM_NOTE, lands: 'Third' },
  { path: '/', titles: ['First', 'Second'], left: 'Second', how: 'Archive', lands: 'First' },
  { path: '/', titles: ['First'], left: 'First', how: 'Archive', lands: null },
  { path: '/', titles: ['First'], left: 'First', how: FROM_NOTE, lands: null },
  { path: '/trash', titles: ['First'], left: 'First', how: 'Delete forever', lands: null },
];

// Reduced motion ends the exit at once, so the Card can be gone before a dialog hands focus back.
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`with reduced motion ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    for (const { path, titles, left, how, lands } of CASES) {
      test(`${how} of ${left} of ${titles.length} on ${path} hands focus to ${lands ?? 'the heading'}`, async ({
        page,
      }) => {
        await feedOf(page, path, titles);
        await moveByKeyboard(page, left, how);
        await expect(
          lands
            ? openButton(page, lands)
            : page.getByRole('heading', { name: HEADING[path], level: 1 })
        ).toBeFocused();
      });
    }
  });
}

// A Sync, or another tab, moves Notes too; focus that is elsewhere stays where it is.
test('a Card moved from another tab leaves focus where it is', async ({ page, context }) => {
  await feedOf(page, '/', ['First', 'Second', 'Third']);
  const search = page.getByRole('searchbox', { name: 'Search notes' }).filter({ visible: true });
  await search.focus();

  const other = await context.newPage();
  await other.goto('/');
  await card(other, 'Second').getByRole('button', { name: 'Archive' }).click();
  await expect(card(page, 'Second')).toHaveCount(0);

  await expect(search).toBeFocused();
});
