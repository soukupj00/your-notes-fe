import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SlashMenuList, type SlashMenuListHandle } from './SlashMenuList';
import type { SlashItem } from './slashItems';

const t = (key: string) => key;

// Real registry ids: the list resolves its icon and its name through the
// registry now, so a made-up key would render a row with neither.
const items: SlashItem[] = [
  { key: 'bullet-list', keywords: [], run: vi.fn() },
  { key: 'blockquote', keywords: [], run: vi.fn() },
  { key: 'divider', keywords: [], run: vi.fn() },
];

function renderList(props: Partial<React.ComponentProps<typeof SlashMenuList>> = {}) {
  const ref = createRef<SlashMenuListHandle>();
  const command = props.command ?? vi.fn();
  const onHighlight = props.onHighlight ?? vi.fn();
  render(
    <SlashMenuList
      ref={ref}
      id="menu"
      items={items}
      command={command}
      onHighlight={onHighlight}
      t={t}
      {...props}
    />
  );
  return { ref, command, onHighlight };
}

/** Keys arrive from the Suggestion plugin, so they go straight to the handle, inside `act`
 *  so each highlight move is flushed before the next press. */
function press(ref: React.RefObject<SlashMenuListHandle | null>, key: string) {
  let handled: boolean | undefined;
  act(() => {
    handled = ref.current?.onKeyDown({ event: new KeyboardEvent('keydown', { key }) });
  });
  return handled;
}

describe('SlashMenuList', () => {
  it('renders one option per item in a named listbox', () => {
    renderList();
    const listbox = screen.getByRole('listbox', { name: 'editor.slash.label' });
    expect(listbox).toHaveAttribute('id', 'menu');
    expect(within(listbox).getAllByRole('option')).toHaveLength(3);
  });

  it('takes the top item when Enter is pressed without moving', () => {
    const { ref, command } = renderList();
    press(ref, 'Enter');
    expect(command).toHaveBeenCalledWith(items[0]);
  });

  it('walks the list with the arrow keys', () => {
    const { ref, command } = renderList();
    press(ref, 'ArrowDown');
    press(ref, 'ArrowDown');
    press(ref, 'Enter');
    expect(command).toHaveBeenCalledWith(items[2]);
  });

  // Wrapping matters: the list is short, so the fastest way to the last item is up.
  it('wraps around at both ends', () => {
    const { ref, command } = renderList();
    press(ref, 'ArrowUp');
    press(ref, 'Enter');
    expect(command).toHaveBeenCalledWith(items[2]);
  });

  // `data-highlighted` is the attribute Radix menus set, which the forced-colours rule in
  // globals.css repaints.
  it('marks only the highlighted row as highlighted and selected', () => {
    const { ref } = renderList();
    press(ref, 'ArrowDown');
    const rows = screen.getAllByRole('option');
    expect(rows.map((row) => row.hasAttribute('data-highlighted'))).toEqual([false, true, false]);
    expect(rows.map((row) => row.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ]);
  });

  // The text keeps focus, so its `aria-activedescendant` is what a screen reader follows.
  it('reports the highlighted option as it moves', () => {
    const { ref, onHighlight } = renderList();
    expect(onHighlight).toHaveBeenLastCalledWith(screen.getAllByRole('option')[0].id);

    press(ref, 'ArrowUp');

    expect(onHighlight).toHaveBeenLastCalledWith(screen.getAllByRole('option')[2].id);
  });

  it('runs the row a pointer presses', async () => {
    const { command } = renderList();
    await userEvent.click(screen.getAllByRole('option')[1]);
    expect(command).toHaveBeenCalledWith(items[1]);
  });

  it('leaves keys it does not own to the editor', () => {
    const { ref } = renderList();
    expect(press(ref, 'ArrowDown')).toBe(true);
    expect(press(ref, 'a')).toBe(false);
  });

  // The list never holds focus, so the browser will not scroll to the highlight itself.
  it('scrolls the highlighted row into view as the selection moves', () => {
    const scrollIntoView = vi.fn();
    // jsdom implements no layout, so this method does not exist there at all.
    Element.prototype.scrollIntoView = scrollIntoView;

    const { ref } = renderList();
    scrollIntoView.mockClear();

    press(ref, 'ArrowDown');

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('says so in a status line when a query matches nothing, with no option highlighted', () => {
    const { onHighlight } = renderList({ items: [] });
    expect(screen.getByRole('status')).toHaveTextContent('editor.slash.noResults');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onHighlight).toHaveBeenLastCalledWith(null);
  });

  // A live region announces a change to what it holds, so it is there before the list empties.
  it('keeps the status line mounted and silent while options match', () => {
    renderList();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
