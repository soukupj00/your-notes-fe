import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useFocusAfterLeave } from './useFocusAfterLeave.ts';

const byName = (name: string) => document.querySelector<HTMLElement>(`[name="${name}"]`);

/**
 * A list whose buttons leave when told to, a fallback, a field to move focus to and a dialog.
 * Pressing an item's Leave registers it, with its neighbours and the fallback as candidates.
 */
function List({
  items,
  unfocusable = [],
  dialog,
  onLeave,
}: {
  items: string[];
  unfocusable?: string[];
  dialog?: 'open' | 'closed';
  onLeave?: (forget: () => void) => void;
}) {
  const handOn = useFocusAfterLeave();
  return (
    <>
      {items.map((item) => (
        <button key={item} type="button" name={item} disabled={unfocusable.includes(item)}>
          {item}
        </button>
      ))}
      {items.map((item) => (
        <button
          key={`leave-${item}`}
          type="button"
          onClick={(event) => {
            const others = items.filter((other) => other !== item);
            const leaving = event.currentTarget.ownerDocument.getElementsByName(item)[0];
            const forget = handOn(leaving, () => [...others, 'fallback'].map(byName));
            onLeave?.(forget);
          }}
        >
          Leave {item}
        </button>
      ))}
      <button type="button" name="fallback">
        fallback
      </button>
      <input aria-label="Elsewhere" />
      {dialog && (
        <div role="dialog" data-state={dialog}>
          <button type="button">Cancel</button>
        </div>
      )}
    </>
  );
}

/** The observer reports a removal a microtask after React's commit. */
async function flush() {
  await act(async () => {});
}

function leaveWithFocus(item: string) {
  fireEvent.click(screen.getByRole('button', { name: `Leave ${item}` }));
  screen.getByRole('button', { name: item }).focus();
}

describe('useFocusAfterLeave', () => {
  it('hands focus to the first candidate once the item has gone', async () => {
    const { rerender } = render(<List items={['a', 'b', 'c']} />);
    leaveWithFocus('a');

    rerender(<List items={['b', 'c']} />);
    await flush();

    expect(screen.getByRole('button', { name: 'b' })).toHaveFocus();
  });

  it('skips a candidate that cannot take focus', async () => {
    const { rerender } = render(<List items={['a', 'b', 'c']} unfocusable={['b']} />);
    leaveWithFocus('a');

    rerender(<List items={['b', 'c']} unfocusable={['b']} />);
    await flush();

    expect(screen.getByRole('button', { name: 'c' })).toHaveFocus();
  });

  it('falls back when no neighbour is left', async () => {
    const { rerender } = render(<List items={['a']} />);
    leaveWithFocus('a');

    rerender(<List items={[]} />);
    await flush();

    expect(screen.getByRole('button', { name: 'fallback' })).toHaveFocus();
  });

  it('leaves focus the user has moved', async () => {
    const { rerender } = render(<List items={['a', 'b']} />);
    leaveWithFocus('a');
    screen.getByRole('textbox', { name: 'Elsewhere' }).focus();

    rerender(<List items={['b']} />);
    await flush();

    expect(screen.getByRole('textbox', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('waits for a confirm dialog fading out with focus inside', async () => {
    const { rerender } = render(<List items={['a', 'b']} dialog="open" />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave a' }));
    screen.getByRole('button', { name: 'Cancel' }).focus();

    rerender(<List items={['b']} dialog="closed" />);
    await flush();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    rerender(<List items={['b']} />);
    await flush();
    expect(screen.getByRole('button', { name: 'b' })).toHaveFocus();
  });

  it('forgets an item whose fading dialog opened again for another', async () => {
    const { rerender } = render(<List items={['a', 'b']} dialog="open" />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave a' }));
    screen.getByRole('button', { name: 'Cancel' }).focus();
    rerender(<List items={['b']} dialog="closed" />);
    await flush();

    rerender(<List items={['b']} dialog="open" />);
    await flush();
    rerender(<List items={['b']} />);
    await flush();

    expect(document.body).toHaveFocus();
  });

  it('forgets an item that left while an open dialog held focus', async () => {
    const { rerender } = render(<List items={['a', 'b']} dialog="open" />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave a' }));
    screen.getByRole('button', { name: 'Cancel' }).focus();

    rerender(<List items={['b']} dialog="open" />);
    await flush();
    rerender(<List items={['b']} />);
    await flush();

    expect(document.body).toHaveFocus();
  });

  it('does nothing once the leave is forgotten', async () => {
    let forget = () => {};
    const { rerender } = render(<List items={['a', 'b']} onLeave={(it) => (forget = it)} />);
    leaveWithFocus('a');
    forget();

    rerender(<List items={['b']} onLeave={(it) => (forget = it)} />);
    await flush();

    expect(document.body).toHaveFocus();
  });
});
