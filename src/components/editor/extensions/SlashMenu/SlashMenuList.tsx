import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { getToolbarItem } from '@/components/editor/toolbar/registry';
import { icons } from '@/components/icons';
import { cn } from '@/lib/utils.ts';
import type { TFunction } from '../button-types';
import { type SlashItem, slashItemLabelKey } from './slashItems';

export interface SlashMenuListProps {
  id: string;
  items: SlashItem[];
  command: (item: SlashItem) => void;
  /** The highlighted option's id, or null when nothing matches. */
  onHighlight: (optionId: string | null) => void;
  t: TFunction;
}

/** What the Suggestion plugin calls on the rendered list to steer it. */
export interface SlashMenuListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

/** Keys arrive forwarded by the Suggestion plugin. The list never takes focus, or typing
 *  the query would stop working the moment the menu opened; the text points at the
 *  highlighted option instead (`aria-activedescendant`, set by `SlashMenu.ts`). */
export const SlashMenuList = forwardRef<SlashMenuListHandle, SlashMenuListProps>(
  function SlashMenuList({ id, items, command, onHighlight, t }, ref) {
    const [selected, setSelected] = useState(0);
    const [syncedItems, setSyncedItems] = useState(items);
    const listRef = useRef<HTMLDivElement>(null);

    // Each keystroke hands down a new filtered array: reset the highlight so it never points
    // past a shorter list. Done during render, because an effect renders twice per keystroke.
    if (items !== syncedItems) {
      setSyncedItems(items);
      setSelected(0);
    }

    // The list never holds focus, so the browser will not scroll to the highlight for us.
    // `nearest` leaves the list still while the highlight moves within the visible rows.
    useEffect(() => {
      const row = listRef.current?.children[selected];
      row?.scrollIntoView?.({ block: 'nearest' });
    }, [selected]);

    const highlighted = items[selected];
    const highlightedId = highlighted ? optionId(id, highlighted) : null;
    useEffect(() => onHighlight(highlightedId), [highlightedId, onHighlight]);

    useImperativeHandle(ref, () => ({
      onKeyDown: ({ event }) => {
        if (items.length === 0) return false;
        if (event.key === 'ArrowUp') {
          setSelected((i) => (i + items.length - 1) % items.length);
          return true;
        }
        if (event.key === 'ArrowDown') {
          setSelected((i) => (i + 1) % items.length);
          return true;
        }
        if (event.key === 'Enter') {
          command(items[selected]);
          return true;
        }
        return false;
      },
    }));

    return (
      <>
        {items.length > 0 && (
          <div
            ref={listRef}
            id={id}
            role="listbox"
            aria-label={t('editor.slash.label')}
            // The caret must stay in the query for the press to run the row; the editor's
            // wrapper would otherwise send it to the end of the Note.
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            className="max-h-72 w-60 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {items.map((item, index) => {
              const registryItem = getToolbarItem(item.key);
              const Icon = registryItem ? icons[registryItem.icon] : null;
              return (
                // Keys reach the options through the text, which points at the highlighted one.
                // biome-ignore lint/a11y/useFocusableInteractive: as above
                // biome-ignore lint/a11y/useKeyWithClickEvents: as above
                <div
                  key={item.key}
                  id={optionId(id, item)}
                  role="option"
                  aria-selected={index === selected}
                  data-highlighted={index === selected || undefined}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => command(item)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm',
                    index === selected && 'bg-accent text-accent-foreground'
                  )}
                >
                  {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
                  <span className="truncate">{t(slashItemLabelKey(item))}</span>
                </div>
              );
            })}
          </div>
        )}
        {/* Mounted with the menu, since a live region announces only what changes inside it;
            a caret moved into an old "/zz" is left unannounced. */}
        <div
          role="status"
          className={cn(
            items.length === 0 &&
              'rounded-md border bg-popover px-3 py-2 text-muted-foreground text-sm shadow-md'
          )}
        >
          {items.length === 0 && t('editor.slash.noResults')}
        </div>
      </>
    );
  }
);

function optionId(listboxId: string, item: SlashItem) {
  return `${listboxId}-${item.key}`;
}
