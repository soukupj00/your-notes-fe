/** `candidates` are stored indices in visual order. Indices above the item's own shift
 *  down by one once it is removed, which is all the arithmetic there is. */
export function dropIndex(stored: number, candidates: number[], slot: number): number {
  if (candidates.length === 0) return stored;
  const afterRemoval = (index: number) => (index > stored ? index - 1 : index);
  if (slot < candidates.length) return afterRemoval(candidates[slot]);
  return afterRemoval(candidates[candidates.length - 1]) + 1;
}

export interface TaskItemDragArgs {
  /** The pointerdown that begins the gesture, on the grip. */
  event: PointerEvent;
  item: HTMLElement;
  /** Called on drop with the child index for `moveTaskItem`, or not at all when nothing moved. */
  onDrop: (to: number) => void;
}

interface Band {
  top: number;
  bottom: number;
}

/** Scroll speed in px per ms per zone depth, and the depth past the edge where it stops growing. */
const SCROLL_SPEED = 0.3;
const MAX_DEPTH = 3;
/** A frame longer than this (a background tab, a pause) scrolls as if it were this long. */
const MAX_FRAME_MS = 50;

/** Signed scroll speed in px per ms: zero outside the two edge zones, growing with how far the
 *  pointer is into one and on past the edge, up to a cap. */
export function autoScrollSpeed(y: number, band: Band, zone: number): number {
  const depth = (into: number) => SCROLL_SPEED * Math.min(Math.max(into, 0) / zone, MAX_DEPTH);
  if (y > band.bottom - zone) return depth(y - (band.bottom - zone));
  if (y < band.top + zone) return -depth(band.top + zone - y);
  return 0;
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let at = el.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if ((overflowY === 'auto' || overflowY === 'scroll') && at.scrollHeight > at.clientHeight) {
      return at;
    }
  }
  return null;
}

/** The scroller's content box on screen, less what is pinned over its edges. On a phone the
 *  sheet's format toolbar sits over its bottom and its padding holds the status bar, so a
 *  finger has room past both edges, where the scroll runs fastest. */
function visibleBand(scroller: HTMLElement, x: number): Band {
  const rect = scroller.getBoundingClientRect();
  const style = getComputedStyle(scroller);
  const top = Math.max(rect.top + Number.parseFloat(style.paddingTop), 0);
  const bottom = Math.min(rect.bottom - Number.parseFloat(style.paddingBottom), window.innerHeight);
  const pinnedAt = (y: number, edge: 'top' | 'bottom') => {
    const hit = document.elementFromPoint(x, y);
    if (!hit || !scroller.contains(hit)) return null;
    let pinned: Element | null = null;
    for (let at: Element | null = hit; at && at !== scroller; at = at.parentElement) {
      const { position, [edge]: inset } = getComputedStyle(at);
      if (position === 'fixed' || (position === 'sticky' && inset !== 'auto')) pinned = at;
    }
    return pinned?.getBoundingClientRect() ?? null;
  };
  return {
    top: pinnedAt(top + 1, 'top')?.bottom ?? top,
    bottom: pinnedAt(bottom - 1, 'bottom')?.top ?? bottom,
  };
}

const DRAGGING = 'task-item-dragging';
const DROP_BEFORE = 'task-item-drop-before';
const DROP_AFTER = 'task-item-drop-after';

/** Pointer events, not HTML5 drag, which never fires on touch. The row follows the pointer
 *  by transform until the drop, and lands only among rows shown in its own group: with
 *  sinking on, checked rows sit apart (ADR 0013). */
export function startTaskItemDrag({ event, item, onDrop }: TaskItemDragArgs): void {
  const list = item.parentElement;
  if (!list || event.button !== 0 || !event.isPrimary) return;
  const grip = event.currentTarget as HTMLElement;
  const siblings = () => Array.from(list.children);
  const rows = siblings().filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el !== item
  );
  const group = item.dataset.checked;
  const sinking = document.documentElement.hasAttribute('data-sink-checked');
  const candidates = rows
    .filter((row) => !sinking || row.dataset.checked === group)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  const stored = siblings().indexOf(item);
  const storedOf = (row: HTMLElement) => siblings().indexOf(row);

  const startY = event.clientY;
  // Where the row already sits among its candidates, so a drop back into the
  // same slot is a no-op rather than a spurious transaction.
  const itemTop = item.getBoundingClientRect().top;
  let slot = candidates.filter((row) => row.getBoundingClientRect().top < itemTop).length;
  const initialSlot = slot;

  const clearMarks = () => {
    for (const row of candidates) row.classList.remove(DROP_BEFORE, DROP_AFTER);
  };
  const mark = () => {
    clearMarks();
    if (candidates.length === 0) return;
    if (slot < candidates.length) candidates[slot].classList.add(DROP_BEFORE);
    else candidates[candidates.length - 1].classList.add(DROP_AFTER);
  };

  const scroller = scrollerOf(list);
  const listRect = list.getBoundingClientRect();
  const band = scroller && visibleBand(scroller, listRect.left + listRect.width / 2);
  const zone = band ? Math.min(item.offsetHeight, (band.bottom - band.top) / 3) : 0;
  const startScroll = scroller?.scrollTop ?? 0;
  // Measured before the row moves: a translated row grows the scrollable overflow, which the
  // scroll would otherwise chase without end.
  const scrollEnd = scroller ? scroller.scrollHeight - scroller.clientHeight : 0;
  let pointerY = startY;

  /** Keeps the row under the pointer as the Note scrolls, and the slot under a pointer that
   *  went past an edge on the last row it can see. */
  const follow = () => {
    const scrolled = (scroller?.scrollTop ?? 0) - startScroll;
    item.style.transform = `translateY(${pointerY - startY + scrolled}px)`;
    const y = band ? Math.min(Math.max(pointerY, band.top), band.bottom) : pointerY;
    slot = candidates.filter((row) => {
      const rect = row.getBoundingClientRect();
      return rect.top + rect.height / 2 < y;
    }).length;
    mark();
  };

  const onMove = (move: PointerEvent) => {
    pointerY = move.clientY;
    follow();
  };

  let frame = 0;
  let lastTime: number | null = null;
  const scrollStep = (time: number) => {
    // A row rebuilt under the pointer (a Sync) never hears its pointerup.
    if (!item.isConnected) return finish(false);
    if (scroller && band && lastTime !== null) {
      const step = autoScrollSpeed(pointerY, band, zone) * Math.min(time - lastTime, MAX_FRAME_MS);
      if (step < 0) scroller.scrollTop += step;
      else if (step > 0 && scroller.scrollTop < scrollEnd) {
        scroller.scrollTop = Math.min(scroller.scrollTop + step, scrollEnd);
      }
    }
    lastTime = time;
    frame = requestAnimationFrame(scrollStep);
  };

  // Ahead of the Note's dialog, which closes on an Escape not yet handled in the document's
  // capture phase.
  const onKey = (key: KeyboardEvent) => {
    if (key.key !== 'Escape') return;
    key.preventDefault();
    finish(false);
  };

  const finish = (dropped: boolean) => {
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', onKey, { capture: true });
    scroller?.removeEventListener('scroll', follow);
    grip.removeEventListener('pointermove', onMove);
    grip.removeEventListener('pointerup', onUp);
    grip.removeEventListener('pointercancel', onCancel);
    if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
    item.style.transform = '';
    item.classList.remove(DRAGGING);
    clearMarks();
    if (dropped && slot !== initialSlot) {
      onDrop(dropIndex(stored, candidates.map(storedOf), slot));
    }
  };
  const onUp = () => finish(true);
  const onCancel = () => finish(false);

  event.preventDefault();
  grip.setPointerCapture(event.pointerId);
  item.classList.add(DRAGGING);
  grip.addEventListener('pointermove', onMove);
  grip.addEventListener('pointerup', onUp);
  grip.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey, { capture: true });
  scroller?.addEventListener('scroll', follow);
  frame = requestAnimationFrame(scrollStep);
}
