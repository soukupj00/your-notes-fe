import { expect, type Page, test } from '@playwright/test';
import { newTextNote, skipTour } from './helpers';

type Frame = { feed: string; width: number; transform: string; overflow: number };

/**
 * Reads the last Card, which moves at every width, and the page's sideways overflow on every frame
 * for two seconds. In the page, since Playwright's round trips outlast the frames that matter; a
 * string, as in `skipTour`.
 */
const SAMPLE_FRAMES = `window.__frames = new Promise((resolve) => {
  const feed = document.querySelector('ul[data-layout]');
  const root = document.documentElement;
  const read = () => ({
    feed: feed.dataset.layout + ' ' + feed.clientWidth,
    width: feed.lastElementChild.offsetWidth,
    transform: feed.lastElementChild.style.transform,
    overflow: root.scrollWidth - root.clientWidth,
  });
  const frames = [read()];
  const start = performance.now();
  const tick = (now) => {
    frames.push(read());
    if (now - start < 2000) requestAnimationFrame(tick);
    else resolve(frames);
  };
  requestAnimationFrame(tick);
});
true;`;

const switches: { name: string; desktopOnly?: boolean; act: (page: Page) => Promise<void> }[] = [
  {
    name: 'the view toggle',
    act: (page) => page.getByRole('button', { name: 'Stack view' }).click(),
  },
  {
    name: 'a narrower window',
    desktopOnly: true,
    act: (page) => page.setViewportSize({ width: 1100, height: 720 }),
  },
];

// DESIGN.md (Layout): one reflow, then only the transform travels; a width spring re-flows and
// re-packs the whole wall on every frame.
for (const { name, desktopOnly, act } of switches) {
  test(`${name} gives each Card its new width at once, then moves it`, async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(desktopOnly && isMobile), 'a phone window does not resize');
    await skipTour(page);
    await page.goto('/');
    for (const title of ['First', 'Second', 'Third']) await newTextNote(page, title);
    await page.getByRole('button', { name: 'Stack view' }).waitFor();

    await page.evaluate(SAMPLE_FRAMES);
    await act(page);
    const frames = await page.evaluate<Frame[]>('window.__frames');
    const changed = frames.findIndex((frame) => frame.feed !== frames[0].feed);
    expect(changed).toBeGreaterThan(0);
    const early = frames[changed + 2];

    const last = page.locator('ul[data-layout] > li').last();
    const read = () =>
      last.evaluate((li) => ({ width: li.offsetWidth, transform: li.style.transform }));
    await expect
      .poll(async () => {
        const before = await read();
        await page.waitForTimeout(250);
        return JSON.stringify(before) === JSON.stringify(await read());
      })
      .toBe(true);
    const end = await read();

    expect(end.width).not.toBe(frames[0].width);
    expect(early.width).toBe(end.width);
    expect(early.transform).not.toBe(end.transform);
    expect(Math.max(...frames.map((frame) => frame.overflow))).toBe(0);
  });
}
