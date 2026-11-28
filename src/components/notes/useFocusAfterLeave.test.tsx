import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it } from 'vitest';
import { useFocusAfterLeave } from './useFocusAfterLeave.ts';

/** The feed's shape: one item per Note, an open button, a control, and a dialog in a portal. */
function Feed({ ids, dialogFor }: { ids: string[]; dialogFor?: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardFocusHandlers = useFocusAfterLeave(listRef, ids, headingRef);
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        Notes
      </h1>
      <input aria-label="Search" />
      <ul ref={listRef}>
        {ids.map((id) => (
          <li key={id} data-note-feed-id={id} {...cardFocusHandlers(id)}>
            <button type="button" data-slot="note-card-open" aria-label={`Open ${id}`} />
            <button type="button">Archive {id}</button>
            {dialogFor === id &&
              createPortal(<button type="button">Delete {id}</button>, document.body)}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The MutationObserver reports the removal a microtask after React's commit. */
async function leave(rerender: (ui: React.ReactElement) => void, ui: React.ReactElement) {
  await act(async () => {
    rerender(ui);
  });
}

describe('useFocusAfterLeave', () => {
  it.each([
    {
      why: 'the Card that followed it',
      from: 'abc',
      to: 'ac',
      press: 'Archive b',
      lands: 'Open c',
    },
    { why: 'the one before it', from: 'abc', to: 'ab', press: 'Archive c', lands: 'Open b' },
    { why: 'the heading', from: 'a', to: '', press: 'Archive a', lands: 'Notes' },
    // Delete forever asks in a dialog that is the Card's own, so it leaves with the Card.
    {
      why: 'the next Card from its dialog',
      from: 'abc',
      to: 'ac',
      press: 'Delete b',
      lands: 'Open c',
    },
    // A Sync can move another Note in the same update; the index the Card held then means nothing.
    {
      why: 'its follower past a Sync',
      from: 'abcd',
      to: 'cd',
      press: 'Archive b',
      lands: 'Open c',
    },
  ])('a leaving Card that holds focus hands it to $why', async ({ from, to, press, lands }) => {
    const { rerender } = render(<Feed ids={[...from]} dialogFor="b" />);
    screen.getByRole('button', { name: press }).focus();

    await leave(rerender, <Feed ids={[...to]} />);

    expect(
      screen.getByRole(lands === 'Notes' ? 'heading' : 'button', { name: lands })
    ).toHaveFocus();
  });

  // A Sync, or another tab, moves Notes too.
  it('leaves focus where it is when the leaving Card does not hold it', async () => {
    const { rerender } = render(<Feed ids={['a', 'b', 'c']} />);
    screen.getByRole('button', { name: 'Archive b' }).focus();
    screen.getByRole('textbox', { name: 'Search' }).focus();

    await leave(rerender, <Feed ids={['a', 'c']} />);

    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
  });
});
