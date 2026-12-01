import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { useFocusAfterRowLeaves } from './useFocusAfterRowLeaves.ts';

/**
 * A Settings section's shape: a button per row, a fallback, and a dialog elsewhere on the page.
 * Clicking Close hands `closeEvent` to the hook as that dialog's close would.
 */
function Section({
  rows,
  dialog,
  closeEvent,
}: {
  rows: string[];
  dialog?: 'open' | 'closed';
  closeEvent: Event;
}) {
  const fallback = useRef<HTMLButtonElement>(null);
  const { section, leave, onCloseAutoFocus } = useFocusAfterRowLeaves(fallback);
  return (
    <>
      <section ref={section}>
        {rows.map((row) => (
          <button
            key={row}
            type="button"
            data-row-action
            onClick={(event) => leave(event.currentTarget)}
          >
            Remove {row}
          </button>
        ))}
        <button ref={fallback} type="button">
          Add
        </button>
      </section>
      {dialog && (
        <div role="dialog" data-state={dialog}>
          <button type="button">Cancel</button>
        </div>
      )}
      <button type="button" onClick={() => onCloseAutoFocus(closeEvent)}>
        Close
      </button>
    </>
  );
}

const closeEvent = () => new Event('focusScope.autoFocusOnUnmount', { cancelable: true });

describe('useFocusAfterRowLeaves', () => {
  it('lets the closing dialog hand focus on when the row left while it faded out', () => {
    const event = closeEvent();
    const { rerender } = render(
      <Section rows={['A', 'B', 'C']} dialog="open" closeEvent={event} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove B' }));
    screen.getByRole('button', { name: 'Cancel' }).focus();

    rerender(<Section rows={['A', 'C']} dialog="closed" closeEvent={event} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByRole('button', { name: 'Remove C' })).toHaveFocus();
  });

  it('forgets a row that left while another, open dialog held focus', () => {
    const event = closeEvent();
    const { rerender } = render(<Section rows={['A', 'B', 'C']} closeEvent={event} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove B' }));
    rerender(<Section rows={['A', 'B', 'C']} dialog="open" closeEvent={event} />);
    screen.getByRole('button', { name: 'Cancel' }).focus();

    rerender(<Section rows={['A', 'C']} dialog="open" closeEvent={event} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });
});
