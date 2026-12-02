import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { markCardCap, watchCardCap } from '@/components/cards/cardCap.ts';

// jsdom lays nothing out, so an element's offsets are read from its `data-top`, `data-height`
// and `data-border`, and its offset parent is the Card unless it names a `data-parent`.
const LAYOUT = ['offsetTop', 'offsetHeight', 'offsetParent', 'clientTop'] as const;
const saved = LAYOUT.map((key) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, key));

function offset(key: string) {
  return function (this: HTMLElement) {
    return Number(this.dataset[key] ?? 0);
  };
}

beforeAll(() => {
  Object.defineProperties(HTMLElement.prototype, {
    offsetTop: { configurable: true, get: offset('top') },
    offsetHeight: { configurable: true, get: offset('height') },
    clientTop: { configurable: true, get: offset('border') },
    offsetParent: {
      configurable: true,
      get(this: HTMLElement) {
        return this.parentElement?.closest(`[data-name="${this.dataset.parent ?? 'card'}"]`);
      },
    },
  });
});

afterAll(() => {
  LAYOUT.forEach((key, index) => {
    const descriptor = saved[index];
    if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
  });
});

const row = (top: number) =>
  `<li data-top="${10 + top}" data-height="26"><label><input type="checkbox"></label><div><p>Row</p></div></li>`;
const checklist = (...tops: number[]) => `<ul data-type="taskList">${tops.map(row).join('')}</ul>`;

/** A body 120px tall at offset 10 in the Card's padding box, so the cap is at 130. */
function cardBody(markup: string) {
  const card = document.createElement('div');
  card.dataset.name = 'card';
  card.innerHTML = `<div data-top="10">${markup}</div>`;
  document.body.append(card);
  const body = card.firstElementChild as HTMLElement;
  Object.defineProperties(body, {
    clientHeight: { configurable: true, value: 120 },
    scrollHeight: { configurable: true, value: 200 },
  });
  return body;
}

const inert = (body: HTMLElement, selector: string) =>
  Array.from(body.querySelectorAll(selector), (element) => element.hasAttribute('inert'));

describe('markCardCap', () => {
  it.each([
    { what: 'a row ending on the cap', tops: [0, 94], expected: [false, false] },
    { what: 'a row straddling the cap', tops: [0, 100], expected: [false, true] },
    { what: 'a row below the cap', tops: [0, 130], expected: [false, true] },
  ])('$what', ({ tops, expected }) => {
    const body = cardBody(checklist(...tops));
    markCardCap(body);
    expect(inert(body, 'li')).toEqual(expected);
  });

  it('marks a link and a code block below the cap, and leaves those above it', () => {
    const body = cardBody(
      '<p><a href="#a" data-top="20" data-height="20">a</a></p><pre data-top="40" data-height="40">x</pre>' +
        '<p><a href="#b" data-top="150" data-height="20">b</a></p><pre data-top="170" data-height="40">y</pre>'
    );
    markCardCap(body);
    expect(inert(body, 'a, pre')).toEqual([false, false, true, true]);
  });

  it('frees a row that fits again', () => {
    const body = cardBody(checklist(0, 130));
    markCardCap(body);
    const second = body.querySelectorAll('li')[1];
    second.dataset.top = '36';
    markCardCap(body);
    expect(second.hasAttribute('inert')).toBe(false);
  });

  it('fades only real overflow', () => {
    const body = cardBody(checklist(0));
    markCardCap(body);
    expect(body.hasAttribute('data-clipped')).toBe(true);
    Object.defineProperty(body, 'scrollHeight', { value: 120 });
    markCardCap(body);
    expect(body.hasAttribute('data-clipped')).toBe(false);
  });

  it('adds offsets and borders through a positioned list, up to the body’s offset parent', () => {
    // 10 + 2 (the list's border) + 94 + 26 = 132: past the cap only with the border counted.
    const body = cardBody(
      '<ul data-type="taskList" data-name="list" data-top="10" data-border="2"><li data-parent="list" data-top="94" data-height="26"></li></ul>'
    );
    markCardCap(body);
    expect(inert(body, 'li')).toEqual([true]);
  });
});

describe('watchCardCap', () => {
  it('spares the focused control until focus leaves it', () => {
    const body = cardBody(checklist(0, 80));
    const stop = watchCardCap(body);
    const box = body.querySelectorAll('input')[1];
    box.focus();
    const second = body.querySelectorAll('li')[1];
    second.dataset.top = '140';
    markCardCap(body);
    expect(second.hasAttribute('inert')).toBe(false);

    box.blur();
    expect(second.hasAttribute('inert')).toBe(true);
    stop();
  });

  it('marks a body rebuilt under it', async () => {
    const body = cardBody(checklist(0));
    const stop = watchCardCap(body);
    body.innerHTML = checklist(0, 130);
    await Promise.resolve();
    expect(inert(body, 'li')).toEqual([false, true]);
    stop();
  });
});
