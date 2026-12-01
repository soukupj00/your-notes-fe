import { lazy, type ReactNode, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { NoteContent } from '@/components/NoteContent.tsx';
import { DesktopCaptureBar } from '@/components/notes/DesktopCaptureBar.tsx';
import {
  FLOATING_BOTTOM_BAR,
  FLOATING_BOTTOM_BAR_CLEARANCE,
} from '@/components/notes/floatingBottomBar.ts';
import { QuickCaptureBar } from '@/components/notes/QuickCaptureBar.tsx';
import { useOpenerFocus } from '@/components/notes/useOpenerFocus.ts';
import { TagFilterBar } from '@/components/tags/TagFilterBar.tsx';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog.tsx';
import { Spinner } from '@/components/ui/Spinner.tsx';
import type { NoteFeedScope } from '@/hooks/data/useNoteFeed.ts';
import { useDocumentTitle } from '@/hooks/useDocumentTitle.ts';
import { useFocusAfterNavigation } from '@/hooks/useFocusAfterNavigation.ts';
import { hardwareKeySeen, useKeyboardAffordances } from '@/hooks/useKeyboardAffordances.ts';
import { useOpenNote } from '@/hooks/useOpenNote.ts';
import { useShortcuts } from '@/hooks/useShortcuts.ts';
import { isAppShortcut } from '@/lib/app-shortcut.ts';
import type { Intent } from '@/lib/intent.ts';
import { cn } from '@/lib/utils.ts';

const NoteEditorDialog = lazy(() =>
  import('@/components/notes/NoteEditorDialog.tsx').then((module) => ({
    default: module.NoteEditorDialog,
  }))
);

/** Behind `/`, `/archive`, `/trash` and `/tag/$id`; routes supply only scope and title. */
export function NotesView({
  scope,
  title,
  toolbar,
  showCapture = false,
}: {
  scope: NoteFeedScope;
  title: string;
  /** View-specific actions, e.g. Empty trash. */
  toolbar?: ReactNode;
  showCapture?: boolean;
}) {
  const { t } = useTranslation();
  const headingRef = useFocusAfterNavigation<HTMLHeadingElement>();
  // The Feed is the app's home, so it carries the app's name alone.
  useDocumentTitle(scope.state === 'active' && !scope.tagId ? undefined : title);
  const { openNoteId, opened, openNote, closeNote, dismissMissingNote } = useOpenNote();
  const returnFocus = useOpenerFocus(Boolean(openNoteId), headingRef);
  // A Start begins a draft, a Card opens its Note; either may carry an Intent.
  const start = (intent?: Intent) => openNote(null, intent);
  const newNoteKey = useShortcuts().bindings['new-note'];
  const keyboard = useKeyboardAffordances();

  // The key is the same act as "Take a note", so it lives only where that bar does. It needs a
  // keyboard, which also brings the Shortcuts page to turn it off in (WCAG 2.1.4); asked at the
  // press, so the first key both arms that and opens the Note (ADR 0028).
  useEffect(() => {
    if (!showCapture || openNoteId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(keyboard || hardwareKeySeen()) || !isAppShortcut(event, newNoteKey)) return;
      event.preventDefault();
      openNote(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showCapture, openNoteId, keyboard, newNoteKey, openNote]);

  const underFloatingBar = Boolean(toolbar) || showCapture;

  return (
    <div
      className={cn('relative', underFloatingBar && FLOATING_BOTTOM_BAR_CLEARANCE)}
      data-under-floating-bar={underFloatingBar || undefined}
    >
      {/* Visually hidden, but still the focus target a navigation lands on. */}
      <h1 ref={headingRef} tabIndex={-1} className="sr-only">
        {title}
      </h1>

      {/* One node in two positions, a row on desktop and a floating pill on mobile:
          rendering it twice would duplicate the controls. */}
      {toolbar && (
        <div
          className={cn(
            FLOATING_BOTTOM_BAR,
            'justify-center sm:static sm:mb-4 sm:justify-end sm:px-0 sm:pb-0'
          )}
        >
          <div className="flex items-center gap-2 rounded-full border bg-background px-2 py-1.5 shadow-lg sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
            {toolbar}
          </div>
        </div>
      )}

      {showCapture && <DesktopCaptureBar onStart={start} />}

      <TagFilterBar />

      <NoteContent
        scope={scope}
        openNoteId={openNoteId ?? undefined}
        onSelect={openNote}
        headingRef={headingRef}
      />

      {showCapture && <QuickCaptureBar onStart={start} />}

      {openNoteId && (
        <Suspense
          fallback={
            <Dialog open>
              <DialogContent
                showCloseButton={false}
                // The editor that replaces this decides the opening focus; a close before it
                // arrives returns focus as the editor would.
                onOpenAutoFocus={(event) => event.preventDefault()}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  returnFocus();
                }}
                className="flex items-center justify-center"
              >
                <DialogTitle className="sr-only">{t('notes.loadingEditor')}</DialogTitle>
                <div className="flex items-center gap-2">
                  <Spinner className="size-6" />
                  <span>{t('notes.loadingEditor')}</span>
                </div>
              </DialogContent>
            </Dialog>
          }
        >
          <NoteEditorDialog
            // Stable for the life of an open, so this key cannot remount the editor mid-edit.
            key={openNoteId}
            noteId={openNoteId}
            isNew={opened?.isNew}
            intent={opened?.intent}
            onClose={closeNote}
            onNoteMissing={dismissMissingNote}
            returnFocus={returnFocus}
          />
        </Suspense>
      )}
    </div>
  );
}
