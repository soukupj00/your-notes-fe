import { expect, type Page, test } from '@playwright/test';
import { skipTour } from './helpers';

/**
 * The search field's clear button lives in Chromium's user-agent shadow root, out of reach of
 * locators and `getComputedStyle`, so its style and box are read over CDP.
 */
async function clearButton(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const { result } = await cdp.send('Runtime.evaluate', {
    expression: `[...document.querySelectorAll('input[type=search]')].find((el) => el.checkVisibility())`,
  });
  if (!result.objectId) throw new Error('no visible search field');
  const { nodeId: fieldId } = await cdp.send('DOM.requestNode', { objectId: result.objectId });

  type Node = typeof root;
  const find = (node: Node, test: (node: Node) => boolean): Node | undefined => {
    if (test(node)) return node;
    for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
      const hit = find(child, test);
      if (hit) return hit;
    }
  };
  const field = find(root, (node) => node.nodeId === fieldId);
  const button =
    field && find(field, (node) => !!node.attributes?.includes('-webkit-search-cancel-button'));
  if (!button) throw new Error('no clear button in the visible search field');

  const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', {
    nodeId: button.nodeId,
  });
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId: button.nodeId });
  await cdp.detach();
  const [left, top, right, , , bottom] = model.border;
  return {
    style: Object.fromEntries(computedStyle.map(({ name, value }) => [name, value])),
    centre: { x: (left + right) / 2, y: (top + bottom) / 2 },
  };
}

for (const theme of ['light', 'dark'] as const) {
  test(`in the ${theme} theme the search clear button takes the magnifier's muted ink`, async ({
    page,
  }) => {
    await skipTour(page);
    await page.addInitScript(`localStorage.setItem('vite-ui-theme', '${theme}')`);
    await page.goto('/?q=milk');
    const field = page.getByRole('searchbox').filter({ visible: true });
    await field.focus();

    const { style } = await clearButton(page);
    await expect(page.locator('search svg.lucide-search').filter({ visible: true })).toHaveCSS(
      'color',
      style['background-color']
    );
    expect(style['mask-image']).toMatch(/^url\("data:image\/svg\+xml/);
  });
}

// Forced colours repaints every fill as Canvas, which would hide a masked fill on the field.
test('under forced colours the search clear button is drawn in the system text colour', async ({
  page,
}) => {
  await skipTour(page);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/?q=milk');
  await page.getByRole('searchbox').filter({ visible: true }).focus();

  const canvasText = await page.evaluate<string>(`(() => {
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.color = 'CanvasText';
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  })()`);
  const { style } = await clearButton(page);
  expect(style['background-color']).toBe(canvasText);
});

test('the search clear button empties the field and drops the query from the URL', async ({
  page,
}) => {
  await skipTour(page);
  await page.goto('/?q=milk');
  const field = page.getByRole('searchbox').filter({ visible: true });
  await field.focus();

  const { centre } = await clearButton(page);
  await page.mouse.click(centre.x, centre.y);

  await expect(field).toHaveValue('');
  await expect(page).not.toHaveURL(/q=/);
});
