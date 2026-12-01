import type { Editor } from '@tiptap/react';
import { ChevronDown } from 'lucide-react';
import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { TFunction } from '@/components/editor/extensions/button-types';
import type { IconName } from '@/components/icons';
import { ActionButton, CloseMenuProvider } from '@/components/ui/ActionButton.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.tsx';
import { canRenderItem, resolveItemButton } from './registry';
import { ToolbarLeaf } from './ToolbarLeaf';
import type { ToolbarFamily, ToolbarItem } from './types';

interface ToolbarFamilyMenuProps {
  family: ToolbarFamily;
  /** The family's leaves that are on, in the user's order. Never empty. */
  items: ToolbarItem[];
  editor: Editor;
  t: TFunction;
}

/**
 * A state-reporting family wears its active leaf's icon (`H2` inside a heading), else
 * its own. Collapsing costs information; this pays it back (decision 6).
 */
export function triggerIcon(
  family: ToolbarFamily,
  items: ToolbarItem[],
  editor: Editor,
  t: TFunction
): IconName {
  if (!family.reportsState) return family.icon;
  const active = items.find(
    (item) => resolveItemButton(item, { editor, t })?.componentProps.isActive?.() === true
  );
  return active?.icon ?? family.icon;
}

/**
 * The popover holds the family's real leaf buttons, not re-implemented menu items, so a
 * collapsed family behaves exactly like an expanded one plus a tap.
 */
export const ToolbarFamilyMenu: React.FC<ToolbarFamilyMenuProps> = ({
  family,
  items,
  editor,
  t,
}) => {
  const [open, setOpen] = useState(false);
  const [closedByRow, setClosedByRow] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // At once and without the fade: until the menu is gone its focus trap holds focus and it
  // hides the rest of the page, the recorder's Stop included.
  const close = useCallback(() => {
    flushSync(() => {
      setClosedByRow(true);
      setOpen(false);
    });
    triggerRef.current?.focus();
  }, []);
  const openChange = (next: boolean) => {
    setOpen(next);
    if (next) setClosedByRow(false);
  };

  // An empty popover is worse than no trigger. The bar already filters, so this
  // guards a caller that does not.
  const resolvable = items.filter((item) => canRenderItem(item, { editor, t }));
  if (resolvable.length === 0) return null;

  return (
    // `modal`, as TagPopover: inside the Note's Dialog a non-modal popover cannot scroll.
    <Popover modal open={open} onOpenChange={openChange}>
      <PopoverTrigger asChild>
        <ActionButton
          ref={triggerRef}
          toggleLook
          icon={triggerIcon(family, resolvable, editor, t)}
          tooltip={t(family.labelKey)}
          isActive={() => open}
          className="w-auto shrink-0 gap-0.5 px-1.5"
          data-testid={`toolbar-family-${family.id}`}
        >
          {/* The same chevron the preview strip draws, so Settings matches the bar. */}
          <ChevronDown className="size-3 opacity-60" aria-hidden />
        </ActionButton>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        collisionPadding={8}
        className="w-auto min-w-[12rem] max-w-[min(90vw,18rem)] p-1"
        // Inline: the exit animation's own rule outranks the `animate-none` utility.
        style={closedByRow ? { animation: 'none' } : undefined}
        // A modal popover keeps itself open when focus leaves; this menu closes when a leaf
        // hands focus back to the text, as it did before it was modal.
        onFocusOutside={() => setOpen(false)}
        // Focus a leaf already sent on (the text, the recorder's Stop) stays there; only focus
        // lost with the menu goes back to the trigger.
        onCloseAutoFocus={(event) => {
          if (document.activeElement && document.activeElement !== document.body) {
            event.preventDefault();
          }
        }}
      >
        <CloseMenuProvider value={close}>
          <div className="flex flex-col">
            {resolvable.map((item) => (
              <ToolbarLeaf key={item.id} item={item} editor={editor} t={t} inMenu />
            ))}
          </div>
        </CloseMenuProvider>
      </PopoverContent>
    </Popover>
  );
};
