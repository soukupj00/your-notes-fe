import { expect, test } from '@playwright/test';
import { skipTour } from './helpers';

const TAG = { id: 'phone-header-tag', name: 'Errands' };

/**
 * Enough Notes for the page to scroll well past the header, all in `state` and, with `tagged`,
 * under `TAG`. A string: `tsconfig.node.json` has no DOM lib (see `skipTour`).
 */
function seed(state: 'archived' | 'trashed' | 'active', tagged: boolean) {
  return `new Promise((resolve, reject) => {
    const open = indexedDB.open('NotesDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(['notes', 'tags', 'noteTags'], 'readwrite');
      const now = new Date().toISOString();
      if (${tagged}) {
        tx.objectStore('tags').put({ id: '${TAG.id}', name: '${TAG.name}', createdAt: now, updatedAt: now });
      }
      for (let i = 1; i <= 30; i++) {
        const id = crypto.randomUUID();
        tx.objectStore('notes').put({
          id, header: 'Note ' + i, body: '', state: '${state}',
          trashedAt: '${state}' === 'trashed' ? now : undefined,
          createdAt: now, updatedAt: now,
        });
        if (${tagged}) {
          tx.objectStore('noteTags').put({ noteId: id, tagId: '${TAG.id}', createdAt: now, updatedAt: now });
        }
      }
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  })`;
}

const PAGES = [
  { path: '/', title: null, state: 'active', tagged: false },
  { path: '/archive', title: 'Archive', state: 'archived', tagged: false },
  { path: '/trash', title: 'Trash', state: 'trashed', tagged: false },
  { path: `/tag/${TAG.id}`, title: TAG.name, state: 'active', tagged: true },
] as const;

// The search row used to sit under the title, two pinned rows taking a fifth of a small phone.
for (const { path, title, state, tagged } of PAGES) {
  test(`on a phone ${path} keeps search pinned in one header row, named by its page`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'from `sm:` up search already shares the header row');
    await skipTour(page);
    await page.goto('/');
    // The empty Feed has been read, so the app has opened the database with its stores; seeding
    // before that would create an empty one.
    await expect(page.getByText('No notes yet')).toBeVisible();
    await page.evaluate(seed(state, tagged));
    await page.goto(path);

    const header = page.locator('header');
    const search = header.getByRole('searchbox').filter({ visible: true });
    await expect(page.getByRole('article')).toHaveCount(30);

    // Mobile emulation drops `mouse.wheel`.
    await page.evaluate('window.scrollTo(0, 600)');
    await expect.poll(() => page.evaluate('window.scrollY')).toBeGreaterThan(300);

    await expect(search).toBeInViewport();
    await expect(header.getByRole('button', { name: 'Sort notes' })).toBeInViewport();
    // The Feed is the default surface and carries no legend.
    await expect(search).toHaveAccessibleDescription(title ?? '');
    if (title) await expect(header.getByText(title, { exact: true })).toBeInViewport();
    const box = await header.boundingBox();
    const viewport = page.viewportSize();
    if (!box || !viewport) throw new Error('no header');
    expect(box.y).toBe(0);
    expect(box.height / viewport.height).toBeLessThan(0.12);
  });
}

test('on a phone the header keeps one height from page to page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the phone app bar');
  await skipTour(page);
  const heights = new Set<number>();
  for (const path of ['/', '/archive', '/trash', '/labels', '/settings', '/settings/general']) {
    await page.goto(path);
    await expect(page.locator('header [data-slot="app-bar"]')).toBeVisible();
    const box = await page.locator('header').boundingBox();
    heights.add(box?.height ?? 0);
  }
  expect([...heights]).toHaveLength(1);
});

// Safari on iOS zooms the page when a field under 16px takes focus, and stays zoomed.
test('on a phone the search field is 16px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the field drops to 14px from the md breakpoint up');
  await skipTour(page);
  await page.goto('/');
  await expect(page.getByRole('searchbox', { name: 'Search notes' })).toHaveCSS(
    'font-size',
    '16px'
  );
});
