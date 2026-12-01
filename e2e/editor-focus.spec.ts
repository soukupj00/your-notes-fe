import { expect, type Page, test } from '@playwright/test';
import { card, closeNote, newTextNote, skipTour, startNote } from './helpers';

/**
 * Chrome's own tree, not Playwright's role queries, which apply aria-hidden themselves: Chrome
 * ignores an aria-hidden set while focus is under it, for the rest of the page load.
 */
async function exposedToChrome(page: Page, name: string) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.some((node) => !node.ignored && node.name?.value === name);
}

test.describe('opening focus', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  test('a new note opens with the title focused', async ({ page }) => {
    await startNote(page, 'Note');
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
  });

  // On a phone no field, so the software keyboard stays down, yet focus inside the dialog: left on
  // the Card, it sits under the modal's aria-hidden, where a screen reader never hears the dialog.
  test('an existing note opens with its heading focused on a phone, and the title focused on a desktop', async ({
    page,
    isMobile,
  }) => {
    await newTextNote(page, 'Kept', 'some text');
    await page.getByRole('heading', { name: 'Kept' }).click();

    const title = page.getByRole('textbox', { name: 'Title' });
    await expect(title).toHaveValue('Kept');
    await expect(page.getByRole('dialog', { name: 'Edit note: Kept', exact: true })).toBeVisible();
    if (isMobile) {
      await expect(
        page.getByRole('dialog').getByRole('heading', { name: 'Edit note: Kept', exact: true })
      ).toBeFocused();
    } else {
      await expect(title).toBeFocused();
    }
  });

  // After a reload the first open goes through the loading fallback, the second through the
  // editor alone; either one leaving focus on the Card would leave the feed exposed from then on.
  test('an opened note hides the feed from Chrome, cold and warm', async ({ page }) => {
    await newTextNote(page, 'Kept');
    await page.reload();

    for (const open of ['cold', 'warm']) {
      await expect.poll(() => exposedToChrome(page, 'Toggle navigation'), open).toBe(true);
      await card(page, 'Kept').getByRole('heading', { name: 'Kept', exact: true }).click();
      await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Kept');
      await expect.poll(() => exposedToChrome(page, 'Toggle navigation'), open).toBe(false);
      await closeNote(page);
    }
  });
});

test.describe('keys', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  // Playwright, not Vitest: the Navbar mounts a desktop and a mobile box and only CSS says which
  // one is on screen.
  test('mod+K focuses the search box this width shows', async ({ page }) => {
    await expect(page.getByRole('searchbox')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');

    await expect(page.getByRole('searchbox')).toBeFocused();
  });

  // ADR 0016: the pointer decides whether a shortcut is shown, never the width.
  test('the mod+K chip follows the pointer, not the width', async ({ page, isMobile }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await expect(page.getByRole('searchbox')).toBeVisible();

    await expect(page.locator('kbd:visible')).toHaveCount(isMobile ? 0 : 1);
  });

  // A wide bar shows the Link button and its popover; a collapsed `format` family falls back
  // to a prompt.
  test('mod+K in the body links the text and leaves search alone', async ({ page }) => {
    const url = 'https://example.com';
    page.once('dialog', (dialog) => dialog.accept(url));
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.click();
    await page.keyboard.type('a link');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+k');

    const field = page.getByRole('textbox', { name: 'Link URL' });
    const link = body.locator(`a[href="${url}"]`);
    await expect(field.or(link)).toBeVisible();
    if (await field.isVisible()) {
      await expect(field).toBeFocused();
      await field.fill(url);
      await field.press('Enter');
    }

    await expect(link).toHaveText('a link');
    await expect(body).toBeFocused();
  });

  test('Enter in the title moves to the start of the body', async ({ page }) => {
    await newTextNote(page, 'Kept', 'world');
    await page.getByRole('heading', { name: 'Kept' }).click();
    const title = page.getByRole('textbox', { name: 'Title' });
    await title.click();

    await title.press('Enter');
    await page.keyboard.type('Hello ');

    await expect(page.locator('.tiptap')).toHaveText('Hello world');
    await expect(title).toHaveValue('Kept');
  });

  // Playwright, not Vitest: Radix moves focus a task after the key, and a press in the bar
  // (its empty end, or Bold, which hands focus to the text) once made the next Tab stop on the
  // bar itself.
  test('the toolbar is one Tab stop between the title and the text, crossed by arrows', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'a phone draws the bar below the text');
    await startNote(page, 'Note');
    const title = page.getByRole('textbox', { name: 'Title' });
    const toolbar = page.getByRole('toolbar', { name: 'Editor' });
    const bar = await toolbar.boundingBox();
    if (!bar) throw new Error('the toolbar is not drawn');
    await page.mouse.click(bar.x + bar.width - 4, bar.y + bar.height / 2);

    await title.focus();
    await page.keyboard.press('Tab');
    await expect(toolbar.getByRole('button', { name: 'Undo' })).toBeFocused();
    await toolbar.getByRole('button', { name: 'Bold' }).click();
    await title.focus();
    await page.keyboard.press('Tab');
    await expect(toolbar.getByRole('button', { name: 'Bold' })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(toolbar.getByRole('button', { name: 'Undo' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(toolbar.getByRole('button', { name: 'Redo' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.tiptap')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(toolbar.getByRole('button', { name: 'Redo' })).toBeFocused();
  });

  // Playwright, not Vitest: the modal menu's focus trap and its delayed close decide where
  // focus goes, and jsdom records nothing.
  test('a take started from the toolbar by keyboard moves focus to Stop and back', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['microphone']);
    // Compact, where the default bar keeps Record in the media menu.
    await page.setViewportSize({ width: 600, height: 900 });
    await startNote(page, 'Note');
    const insert = page.getByTestId('toolbar-family-media');
    const stop = page.getByRole('button', { name: 'Stop', exact: true });

    // Read as Stop takes focus: the closing menu once still hid the page from a screen reader.
    await page.evaluate(`document.addEventListener('focusin', (event) => {
      if (event.target.textContent === 'Stop') window.stopHidden = !!event.target.closest('[aria-hidden="true"]');
    })`);
    await insert.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Record audio' }).focus();
    await page.keyboard.press('Enter');
    await expect(stop).toBeFocused();
    expect(await page.evaluate('window.stopHidden')).toBe(false);
    await expect(page.getByRole('button', { name: 'Record audio' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Cancel', exact: true }).press('Enter');
    await expect(insert).toBeFocused();

    await insert.press('Enter');
    await page.getByRole('button', { name: 'Record audio' }).press('Enter');
    await expect(stop).toBeFocused();
    await stop.press('Enter');
    await expect(page.locator('.tiptap')).toBeFocused();
    await expect(page.locator('.tiptap audio')).toHaveCount(1);
  });

  test('Shift+Enter, or an Enter that ends an IME composition, stays in the title', async ({
    page,
  }) => {
    await startNote(page, 'Note');
    const title = page.getByRole('textbox', { name: 'Title' });
    await title.press('Shift+Enter');
    await title.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });

    await expect(title).toBeFocused();
  });

  test('Escape on the link popover goes back to the text', async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone's media family is collapsed, so mod+K prompts instead");
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.click();
    await page.keyboard.type('a link');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('textbox', { name: 'Link URL' })).toBeFocused();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('textbox', { name: 'Link URL' })).toBeHidden();
    await expect(body).toBeFocused();
  });

  test('Escape closes the slash menu and keeps the note open', async ({ page }) => {
    await startNote(page, 'Note');
    await page.locator('.tiptap').click();
    await page.keyboard.type('/');
    const heading = page.getByRole('option', { name: 'Heading 1' });
    await expect(heading).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(heading).toBeHidden();
    await expect(page.locator('.tiptap')).toBeFocused();
  });

  // Focus stays in the text, so the text points a screen reader at the highlighted row.
  test('the text owns the slash menu and follows its highlight', async ({ page }) => {
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.click();
    const menu = page.getByRole('listbox', { name: 'Commands' });
    const highlighted = () =>
      body.evaluate((text) => {
        const id = text.getAttribute('aria-activedescendant');
        const row = id ? text.ownerDocument.getElementById(id) : null;
        return row && `${row.getAttribute('aria-selected')} ${row.textContent}`;
      });

    await page.keyboard.type('/');

    await expect(menu).toBeVisible();
    await expect(body).toHaveAttribute('aria-controls', (await menu.getAttribute('id')) ?? '');
    await expect(body).toHaveAttribute('aria-autocomplete', 'list');
    await expect.poll(highlighted).toBe('true Heading 1');

    await page.keyboard.press('ArrowDown');
    await expect.poll(highlighted).toBe('true Heading 2');

    // ProseMirror rewrites the attributes it owns on every keystroke.
    await page.keyboard.type('bul');
    await expect.poll(highlighted).toBe('true Bullet list');

    await page.keyboard.type('zz');
    await expect(page.getByRole('status').filter({ hasText: 'Nothing matches' })).toBeVisible();
    await expect(body).not.toHaveAttribute('aria-activedescendant');
    await expect(body).not.toHaveAttribute('aria-controls');

    await page.keyboard.press('Escape');
    await expect(page.getByText('Nothing matches')).toBeHidden();
    await expect(body).not.toHaveAttribute('aria-autocomplete');
  });

  // Mid-Note, so a press that sent the caret to the end would close the menu unrun.
  test('a press on a slash menu row runs it', async ({ page, isMobile }) => {
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.click();
    await page.keyboard.type('one\nmiddle\nthree');
    await body.getByText('middle').click();
    await page.keyboard.press('End');
    // ProseMirror reads a click's caret a moment later, which a key can beat; typing cannot.
    await page.keyboard.type(' two');
    await expect(body.getByText('middle two')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await expect(body.locator('p:has(.suggestion) + p')).toHaveText('three');
    const heading = page.getByRole('option', { name: 'Heading 1' });

    if (isMobile) await heading.tap();
    else await heading.click();

    await expect(heading).toBeHidden();
    await expect(body.locator('h1')).toBeVisible();
    await expect(body.locator('h1 + p')).toHaveText('three');
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  });

  test('the slash menu stays on screen at the bottom of a long note', async ({ page }) => {
    await startNote(page, 'Note');
    await page.locator('.tiptap').click();
    for (let line = 0; line < 40; line++) await page.keyboard.type(`line ${line}\n`);
    await page.keyboard.type('/');
    const menu = page.getByRole('listbox', { name: 'Commands' });

    await expect(menu).toBeInViewport({ ratio: 1 });

    await page.keyboard.type('h');

    await expect(menu).toBeInViewport({ ratio: 1 });
  });

  test('the slash menu follows the caret when the note scrolls', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the wheel is a mouse gesture');
    await startNote(page, 'Note');
    await page.locator('.tiptap').click();
    for (let line = 0; line < 40; line++) await page.keyboard.type(`line ${line}\n`);
    await page.keyboard.type('/');
    const menu = page.getByRole('listbox', { name: 'Commands' });
    const caretLine = page.locator('.tiptap [data-decoration-id]');
    const gap = async () =>
      ((await caretLine.boundingBox())?.y ?? 0) - ((await menu.boundingBox())?.y ?? 0);
    await expect(menu).toBeInViewport({ ratio: 1 });
    const before = await gap();

    await page.getByRole('textbox', { name: 'Title' }).hover();
    await page.mouse.wheel(0, -120);

    await expect(caretLine).not.toBeInViewport();
    await expect.poll(gap).toBeCloseTo(before, 0);
  });
});

// iPadOS 12 says "iPad ... like Mac OS X": a library reading it as no Mac would split search from the
// editor and the chip read it as one.
test.describe('an old iPad', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(`
      const ua = 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1';
      Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => ua });
      Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'iPad' });
      Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    `);
    await skipTour(page);
    await page.goto('/');
  });

  test('takes Cmd+K for search, as the editor takes Cmd for its keys', async ({ page }) => {
    await expect(page.getByRole('searchbox')).toBeVisible();
    await page.keyboard.press('Meta+k');

    await expect(page.getByRole('searchbox')).toBeFocused();
  });
});

test.describe('icon tooltips', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  test('focus handed back after a menu shows no tooltip', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the language menu is desktop chrome');
    await page.getByRole('button', { name: 'Language' }).click();
    await page.getByRole('menuitemradio', { name: /English/ }).click();

    await expect(page.getByRole('button', { name: 'Language' })).toBeFocused();
    // Past the provider's open delay, so a late tooltip would be on screen by now.
    await page.waitForTimeout(1000);
    await expect(page.getByRole('tooltip', { name: 'Language' })).toHaveCount(0);
  });

  test('a keyboard user still gets the tooltip', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the language menu is desktop chrome');
    await page.getByRole('button', { name: 'Toggle theme' }).focus();
    await page.keyboard.press('Shift+Tab');

    await expect(page.getByRole('tooltip', { name: 'Language' })).toBeVisible();
  });
});

test.describe('the empty body', () => {
  test.beforeEach(async ({ page }) => {
    await skipTour(page);
    await page.goto('/');
  });

  // A string: `tsconfig.node.json` has no DOM lib (see `skipTour`).
  const drawnHint = (page: Page) =>
    page.evaluate(
      `getComputedStyle(document.querySelector('[role="dialog"] .tiptap p'), '::before').content`
    );

  // Playwright, not Vitest: jsdom applies no stylesheet, and the hint is drawn by one.
  test('draws its hint until the first character', async ({ page }) => {
    const hint = "Write something, or press '/' for commands…";
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.locator('p').first().waitFor();

    await expect.poll(() => drawnHint(page)).toContain(hint);
    await expect(body).toHaveAttribute('aria-placeholder', hint);

    await body.click();
    await page.keyboard.type('a');
    await expect.poll(() => drawnHint(page)).toBe('none');
    await expect(body).not.toHaveAttribute('aria-placeholder');
    // The hint no longer stands in for a name.
    await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toBeFocused();
  });

  test('keeps its hint off blank lines and off a new Checklist', async ({ page }) => {
    await startNote(page, 'Note');
    const body = page.locator('.tiptap');
    await body.locator('p').first().waitFor();
    await body.click();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowUp');

    await expect.poll(() => drawnHint(page)).toBe('none');
    await expect(body).not.toHaveAttribute('aria-placeholder');

    await closeNote(page);
    await startNote(page, 'Checklist');
    await page.locator('.tiptap li').waitFor();
    await expect(page.locator('.tiptap')).not.toHaveAttribute('aria-placeholder');
  });
});
