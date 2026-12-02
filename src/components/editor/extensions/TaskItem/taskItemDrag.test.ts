import { afterEach, describe, expect, it, vi } from 'vitest';
import { autoScrollSpeed, dropIndex, startTaskItemDrag } from './taskItemDrag';

/** An item lands only among its own group, in visual order: with sinking on, checked and
 *  unchecked rows are shown apart (ADR 0013). */
describe('dropIndex', () => {
  it('moves down: dropped after a later row', () => {
    // stored [A B C D], drag A after C -> [B C A D]
    expect(dropIndex(0, [1, 2, 3], 2)).toBe(2);
  });

  it('moves up: dropped before an earlier row', () => {
    // stored [A B C D], drag D before B -> [A D B C]
    expect(dropIndex(3, [0, 1, 2], 1)).toBe(1);
  });

  it('returns the same index when dropped where it was', () => {
    expect(dropIndex(1, [0, 2, 3], 1)).toBe(1);
  });

  it('lands at the very end', () => {
    expect(dropIndex(0, [1, 2, 3], 3)).toBe(3);
  });

  it('keeps to its group: a checked item shown at the bottom moves among the checked only', () => {
    // stored [u0 c1 u2 c3 c4], sinking shows [u0 u2 | c1 c3 c4]. Drag c4 to the
    // top of the checked group -> it goes before c1 -> stored index 1.
    expect(dropIndex(4, [1, 3], 0)).toBe(1);
  });

  it('is a no-op with nothing to land among', () => {
    expect(dropIndex(2, [], 0)).toBe(2);
  });
});

describe('autoScrollSpeed', () => {
  const band = { top: 100, bottom: 700 };
  const zone = 24;

  it.each([
    ['in the middle', 400, 0],
    ['at the start of the bottom zone', 676, 0],
    ['half way into the bottom zone', 688, 0.15],
    ['at the bottom edge', 700, 0.3],
    ['beyond the bottom edge', 712, 0.45],
    ['far beyond the bottom edge, capped', 900, 0.9],
    ['half way into the top zone, upwards', 112, -0.15],
    ['far above the top edge, capped', 0, -0.9],
  ])('%s', (_, y, speed) => {
    expect(autoScrollSpeed(y, band, zone)).toBeCloseTo(speed);
  });
});

describe('startTaskItemDrag', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  /** Three rows, each with a grip whose press starts the drag, as the node view wires it. */
  function mountList(onDrop: (to: number) => void) {
    const list = document.body.appendChild(document.createElement('ul'));
    for (const name of ['A', 'B', 'C']) {
      const row = list.appendChild(document.createElement('li'));
      const grip = row.appendChild(document.createElement('button'));
      grip.addEventListener('pointerdown', (event) => {
        startTaskItemDrag({ event, item: row, onDrop });
      });
      row.append(name);
    }
    const row = list.children[0] as HTMLElement;
    const grip = row.querySelector('button') as HTMLElement;
    const press = (init: PointerEventInit = {}) =>
      grip.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          isPrimary: true,
          ...init,
        })
      );
    return { row, grip, press };
  }

  it('starts only for the primary button of the primary pointer', () => {
    const { row, grip, press } = mountList(vi.fn());
    press({ button: 2, isPrimary: true });
    press({ button: 0, isPrimary: false });
    expect(row.classList.contains('task-item-dragging')).toBe(false);
    press({ button: 0, isPrimary: true });
    expect(row.classList.contains('task-item-dragging')).toBe(true);
    grip.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  });

  it('cancels on Escape, marked handled so the Note dialog does not close', () => {
    const onDrop = vi.fn();
    const { row, grip, press } = mountList(onDrop);
    press();
    grip.dispatchEvent(new PointerEvent('pointermove', { clientY: 80, pointerId: 1 }));
    const escapeKey = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(escapeKey);

    expect(escapeKey.defaultPrevented).toBe(true);
    expect(row.classList.contains('task-item-dragging')).toBe(false);
    expect(row.style.transform).toBe('');
    grip.dispatchEvent(new PointerEvent('pointerup', { clientY: 80, pointerId: 1 }));
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends a drag whose row was rebuilt under the pointer', async () => {
    const { row, press } = mountList(vi.fn());
    press();
    row.remove();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const escapeKey = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(escapeKey);
    expect(escapeKey.defaultPrevented).toBe(false);
  });

  it('leaves Escape alone once the drag is over', () => {
    const { grip, press } = mountList(vi.fn());
    press();
    grip.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
    const escapeKey = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    document.body.dispatchEvent(escapeKey);
    expect(escapeKey.defaultPrevented).toBe(false);
  });
});
