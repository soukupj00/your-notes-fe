import { TASK_LIST } from '@/lib/body.ts';

/** What the cap can hide that takes focus: a box, a link, a code block that scrolls sideways. */
const FOCUSABLE = `${TASK_LIST} > li, a[href], pre`;

/**
 * Layout offsets, not rects: a checklist FLIP or Motion's layout animation transforms the rows
 * while they are measured.
 */
function bottomWithin(element: HTMLElement, offsetParent: Element | null): number {
  let top = 0;
  for (let node: HTMLElement | null = element; node && node !== offsetParent; ) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
    if (node && node !== offsetParent) top += node.clientTop;
  }
  return top + element.offsetHeight;
}

/**
 * Fades the body only on real overflow, since on a note that simply ends the fade would promise
 * text that is not there. What the cap hides, a row it cuts through included, is `inert`; the
 * focused control is spared, or focus would fall to `body`, and is marked once focus leaves.
 */
export function markCardCap(body: HTMLElement): void {
  body.toggleAttribute('data-clipped', body.scrollHeight > body.clientHeight + 1);

  const cap = body.offsetTop + body.clientTop + body.clientHeight;
  const focused = body.ownerDocument.activeElement;
  for (const element of body.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (element.contains(focused)) continue;
    element.toggleAttribute('inert', bottomWithin(element, body.offsetParent) > cap + 1);
  }
}

/**
 * Marks again when the body is rebuilt (`NoteBody` sets `innerHTML`) or a block in it resizes:
 * a layout or density change, a wider window, a web font arriving after the first paint.
 */
export function watchCardCap(body: HTMLElement): () => void {
  const mark = () => markCardCap(body);
  const resized = new ResizeObserver(mark);
  const watchBlocks = () => {
    resized.disconnect();
    resized.observe(body);
    for (const block of body.children) resized.observe(block);
    mark();
  };
  const rebuilt = new MutationObserver(watchBlocks);
  rebuilt.observe(body, { childList: true });
  body.addEventListener('focusout', mark);
  watchBlocks();
  return () => {
    resized.disconnect();
    rebuilt.disconnect();
    body.removeEventListener('focusout', mark);
  };
}
