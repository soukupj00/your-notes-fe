import * as ToolbarPrimitive from '@radix-ui/react-toolbar';
import type { Editor } from '@tiptap/react';
import type React from 'react';
import { useTranslation } from 'react-i18next';
import { ToolbarRowProvider } from '@/components/ui/ActionButton.tsx';
import { TooltipFloorProvider } from '@/components/ui/tooltip.tsx';
import { edgeFadeStyle, useEdgeFade } from '@/hooks/useEdgeFade.ts';
import { cn } from '@/lib/utils.ts';
import { canRenderItem } from './registry';
import { resolveLayout } from './resolveLayout';
import { ToolbarFamilyMenu } from './ToolbarFamilyMenu';
import { ToolbarLeaf } from './ToolbarLeaf';
import type { ToolbarLayout, WidthClass } from './types';
import { useWidthClass } from './useWidthClass';

interface EditorToolbarProps {
  editor: Editor;
  /** A width with no stored Layout was never customised and renders its built-in default. */
  layouts?: Partial<Record<WidthClass, ToolbarLayout>>;
  /** Mobile only: pin the bar to the bottom so it rides above the virtual keyboard. */
  stickyOnMobile?: boolean;
  className?: string;
}

/**
 * Radix lets focus rest on the bar itself after any press inside it, as a pressed button need not
 * take focus; the bar is never a stop of its own, so focus goes on to its current item.
 */
function enterAtTabStop(event: React.FocusEvent<HTMLDivElement>) {
  if (event.target !== event.currentTarget) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button'));
  (items.find((item) => item.tabIndex === 0) ?? items[0])?.focus();
}

/**
 * Drawn from the user's resolved Layout, one per Width Class (ADR 0011). Compact
 * scrolls rather than wraps: a bar above the keyboard may not take height from the note.
 */
export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  editor,
  layouts,
  stickyOnMobile,
  className,
}) => {
  const { t } = useTranslation();
  const widthClass = useWidthClass();
  // `resolveLayout` does not know which extensions are mounted, so drop what this
  // editor cannot draw first, or an unmounted family renders as an empty box and
  // could be the one that gets pinned.
  const families = resolveLayout(layouts?.[widthClass], widthClass)
    .map((entry) => ({
      ...entry,
      items: entry.items.filter((item) => canRenderItem(item, { editor, t })),
    }))
    .filter((entry) => entry.items.length > 0);
  const compact = widthClass === 'compact';
  const [scrollRef, overflow] = useEdgeFade<HTMLDivElement>(compact);
  const scrolls = overflow.start || overflow.end;
  // The pinned family sits at the left edge, so the start's fade is drawn after it instead.
  const fade = compact && families.length > 0 ? { ...overflow, start: false } : overflow;

  return (
    // Compact's one row sits on the bottom edge, where above is the only room for a tooltip.
    <TooltipFloorProvider value={compact ? null : scrollRef}>
      <ToolbarRowProvider value>
        <ToolbarPrimitive.Root
          ref={scrollRef}
          aria-label={t('editor.toolbar.label')}
          onFocus={enterAtTabStop}
          data-testid="editor-toolbar"
          data-width-class={widthClass}
          data-overflow-start={fade.start || undefined}
          data-overflow-end={fade.end || undefined}
          style={compact ? edgeFadeStyle(fade) : undefined}
          className={cn(
            'flex items-center',
            compact
              ? // The 2px gap is what `.touch-slot` splits between neighbours, and the scroller
                // clips its 44px height without 6px of room above and below (globals.css).
                '-ml-2 gap-0.5 overflow-x-auto [scrollbar-width:none] sm:coarse:py-1.5 [&::-webkit-scrollbar]:hidden [&_*]:-outline-offset-2 [&_button]:shrink-0'
              : 'flex-wrap gap-1',
            // The sheet drops its own padding below `sm:`, so this bar clears the home
            // indicator and the keyboard itself. `--keyboard-inset` is 0 wherever the
            // layout viewport already shrank (`useKeyboardInset`), as on Android.
            stickyOnMobile &&
              'sticky bottom-0 z-10 bg-note-surface pt-1.5 pb-[calc(0.5rem+var(--safe-bottom)+var(--keyboard-inset))]',
            className
          )}
        >
          {families.map(({ family, items, collapsed }, index) => {
            // The first family stays put while the rest scrolls, so undo (first by
            // default) is always in reach on a phone. Why only while the row scrolls,
            // and why that cannot oscillate: editor/CLAUDE.md.
            const pinned = compact && scrolls && index === 0;
            const content = collapsed ? (
              <ToolbarFamilyMenu family={family} items={items} editor={editor} t={t} />
            ) : (
              items.map((item) => <ToolbarLeaf key={item.id} item={item} editor={editor} t={t} />)
            );

            return (
              // On Compact, `contents` keeps a family's buttons in the bar's own row so they
              // spread; only a pinned family needs a box. On Wide a family wraps as one unit.
              <div
                key={family.id}
                data-pinned={pinned || undefined}
                className={
                  pinned
                    ? // No padding: a pin that cost width could latch itself on (editor/CLAUDE.md).
                      'sticky left-0 z-10 flex shrink-0 items-center gap-0.5 bg-note-surface shadow-[-1px_0_var(--note-surface,var(--background))]'
                    : compact
                      ? 'contents'
                      : 'flex items-center gap-1'
                }
              >
                {content}
                {pinned && overflow.start && (
                  <span
                    aria-hidden
                    data-edge-fade
                    className="pointer-events-none absolute inset-y-0 left-full w-6 bg-linear-to-r from-[var(--note-surface,var(--background))] to-transparent"
                  />
                )}
              </div>
            );
          })}
        </ToolbarPrimitive.Root>
      </ToolbarRowProvider>
    </TooltipFloorProvider>
  );
};
