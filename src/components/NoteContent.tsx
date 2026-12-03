import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { NoteFeed } from '@/components/notes/NoteFeed.tsx';
import { useFeedAnnouncement } from '@/components/notes/useFeedAnnouncement.ts';
import { Spinner } from '@/components/ui/Spinner.tsx';
import { useViewMode } from '@/context/viewModeProvider.tsx';
import { type NoteFeedScope, useNoteFeed } from '@/hooks/data/useNoteFeed.ts';
import { useNoteSearchState } from '@/hooks/useNoteSearchState.ts';
import type { Intent } from '@/lib/intent.ts';
import { isFiltered } from '@/lib/note-search-params.ts';
import type { Note } from '@/models.ts';

function emptyKeyFor(scope: NoteFeedScope): string {
  if (scope.state === 'archived') return 'archived';
  if (scope.state === 'trashed') return 'trashed';
  return scope.tagId ? 'tag' : 'active';
}

export function NoteContent({
  scope,
  openNoteId,
  onSelect,
  headingRef,
}: {
  scope: NoteFeedScope;
  /** The Note open in the editor; when it closes, that Note takes its sorted place. */
  openNoteId?: string;
  onSelect: (id: string, intent?: Intent) => void;
  headingRef: RefObject<HTMLElement | null>;
}) {
  const { search } = useNoteSearchState();
  const { notes, loading } = useNoteFeed(scope, search, openNoteId);
  const { t } = useTranslation();
  // A filtered-to-nothing feed is a different message from a genuinely empty
  // one, and each lifecycle view says what *it* is empty of - "No notes yet"
  // is wrong copy for an empty trash.
  const emptyKey = isFiltered(search) ? 'filtered' : emptyKeyFor(scope);
  const announcement = useFeedAnnouncement({
    scope: `${scope.state} ${scope.tagId ?? ''}`,
    search,
    count: notes.length,
    emptyTitle: t(`notes.empty.${emptyKey}.title`),
    hidden: Boolean(openNoteId),
  });

  return (
    <>
      {/* Mounted empty with the Feed: a region only speaks a change to text it already holds. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <FeedBody
        notes={notes}
        loading={loading}
        emptyKey={emptyKey}
        onSelect={onSelect}
        headingRef={headingRef}
        omitTagId={scope.tagId}
      />
    </>
  );
}

function FeedBody({
  notes,
  loading,
  emptyKey,
  onSelect,
  headingRef,
  omitTagId,
}: {
  notes: Note[];
  loading: boolean;
  emptyKey: string;
  onSelect: (id: string, intent?: Intent) => void;
  headingRef: RefObject<HTMLElement | null>;
  omitTagId?: string;
}) {
  const { viewMode } = useViewMode();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="appear-late flex items-center justify-center gap-2 py-12">
        <Spinner className="size-5" />
        <span>{t('notes.loading')}</span>
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-24 text-center text-muted-foreground">
        <p className="font-medium text-foreground text-lg">{t(`notes.empty.${emptyKey}.title`)}</p>
        {emptyKey === 'active' ? (
          // The capture surface depends on width (ADR 0016): the dial below `sm:`, the bar above.
          <>
            <p className="max-w-xs text-sm sm:hidden">{t('notes.empty.active.subtitle')}</p>
            <p className="hidden max-w-xs text-sm sm:block">
              {t('notes.empty.active.subtitleWide')}
            </p>
          </>
        ) : (
          <p className="max-w-xs text-sm">{t(`notes.empty.${emptyKey}.subtitle`)}</p>
        )}
      </div>
    );
  }

  return (
    <NoteFeed
      notes={notes}
      mode={viewMode}
      label={t('notes.feed')}
      onSelect={onSelect}
      headingRef={headingRef}
      omitTagId={omitTagId}
    />
  );
}
