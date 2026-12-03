import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEED_ANNOUNCE_DELAY_MS } from '@/components/notes/useFeedAnnouncement.ts';
import type { NoteFeedScope } from '@/hooks/data/useNoteFeed.ts';
import type { Note } from '@/models.ts';
import { NoteContent } from './NoteContent.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: object) => (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
}));

const notesState = {
  notes: [] as Note[],
  query: '',
  tags: [] as string[],
  sort: 'updated',
  dir: 'desc',
  loading: false,
};
// Search state comes from the URL; this suite is about layout, so stub the
// router-backed hook rather than mounting a router.
vi.mock('@/hooks/useNoteSearchState.ts', () => ({
  useNoteSearchState: () => ({
    search: {
      q: notesState.query,
      sort: notesState.sort,
      dir: notesState.dir,
      tags: notesState.tags,
    },
    setSearch: vi.fn(),
    toggleTag: vi.fn(),
  }),
}));

// The feed query has its own suite; stub it so this test stays about layout.
vi.mock('@/hooks/data/useNoteFeed.ts', () => ({
  useNoteFeed: () => ({ notes: notesState.notes, loading: notesState.loading }),
}));

const viewModeState = { viewMode: 'masonry' as 'masonry' | 'stack' };
vi.mock('@/context/viewModeProvider.tsx', () => ({
  useViewMode: () => viewModeState,
}));

// Measurement and Motion have their own seams; this suite only verifies that
// query results and the chosen mode reach the populated feed.
vi.mock('@/components/notes/NoteFeed.tsx', () => ({
  NoteFeed: ({
    notes,
    mode,
    omitTagId,
  }: {
    notes: Note[];
    mode: 'masonry' | 'stack';
    omitTagId?: string;
  }) => (
    <ul data-testid="note-feed" data-layout={mode} data-omit-tag-id={omitTagId}>
      {notes.map((note) => (
        <li key={note.id} data-testid="note-card">
          {note.id}
        </li>
      ))}
    </ul>
  ),
}));

function note(id: string): Note {
  const now = new Date().toISOString();
  return {
    id,
    header: id,
    body: '',
    state: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

afterEach(() => {
  notesState.notes = [];
  notesState.query = '';
  notesState.tags = [];
  notesState.sort = 'updated';
  notesState.dir = 'desc';
  notesState.loading = false;
  viewModeState.viewMode = 'masonry';
});

describe('NoteContent layout', () => {
  it('uses Masonry by default', () => {
    notesState.notes = [note('a'), note('b')];
    render(<NoteContent scope={{ state: 'active' }} onSelect={vi.fn()} headingRef={createRef()} />);

    expect(screen.getByTestId('note-feed')).toHaveAttribute('data-layout', 'masonry');
  });

  it('passes the Stack choice to the same feed', () => {
    notesState.notes = [note('a'), note('b')];
    viewModeState.viewMode = 'stack';
    render(<NoteContent scope={{ state: 'active' }} onSelect={vi.fn()} headingRef={createRef()} />);

    expect(screen.getByTestId('note-feed')).toHaveAttribute('data-layout', 'stack');
  });

  it('renders one card per note regardless of layout', () => {
    notesState.notes = [note('a'), note('b'), note('c')];
    viewModeState.viewMode = 'stack';
    render(<NoteContent scope={{ state: 'active' }} onSelect={vi.fn()} headingRef={createRef()} />);
    expect(screen.getAllByTestId('note-card')).toHaveLength(3);
  });

  it.each([
    [{ state: 'active', tagId: 'tag-1' } as const, 'tag-1'],
    [{ state: 'active' } as const, undefined],
    [{ state: 'archived' } as const, undefined],
  ])("hands a %o feed's label to its Cards to leave out", (scope, omitted) => {
    notesState.notes = [note('a')];
    render(<NoteContent scope={scope} onSelect={vi.fn()} headingRef={createRef()} />);

    const feed = screen.getByTestId('note-feed');
    if (omitted) expect(feed).toHaveAttribute('data-omit-tag-id', omitted);
    else expect(feed).not.toHaveAttribute('data-omit-tag-id');
  });
});

describe('NoteContent loading', () => {
  // A region that is busy from mount to unmount can never speak (S10).
  it('shows the loading line without making it a status region', () => {
    notesState.loading = true;
    render(<NoteContent scope={{ state: 'active' }} onSelect={vi.fn()} headingRef={createRef()} />);

    const line = screen.getByText('notes.loading');
    expect(line.closest('[role="status"]')).toBeNull();
    expect(line.closest('[aria-busy]')).toBeNull();
  });
});

// Each view says what *it* is empty of: "No notes yet" is the wrong sentence
// for an empty trash or a label nothing is filed under.
describe('NoteContent empty states', () => {
  it.each([
    [{ state: 'active' } as const, 'notes.empty.active.title'],
    [{ state: 'archived' } as const, 'notes.empty.archived.title'],
    [{ state: 'trashed' } as const, 'notes.empty.trashed.title'],
    [{ state: 'active', tagId: 'tag-1' } as const, 'notes.empty.tag.title'],
  ])('describes an empty %o feed with its own copy', (scope, key) => {
    render(<NoteContent scope={scope} onSelect={vi.fn()} headingRef={createRef()} />);
    expect(screen.getByText(key)).toBeInTheDocument();
  });

  it('reports a filtered-to-nothing feed separately from an empty one', () => {
    notesState.query = 'nothing matches this';
    render(
      <NoteContent scope={{ state: 'trashed' }} onSelect={vi.fn()} headingRef={createRef()} />
    );

    expect(screen.getByText('notes.empty.filtered.title')).toBeInTheDocument();
    expect(screen.queryByText('notes.empty.trashed.title')).not.toBeInTheDocument();
  });

  it('points an empty Feed at the capture surface this width shows', () => {
    render(<NoteContent scope={{ state: 'active' }} onSelect={vi.fn()} headingRef={createRef()} />);

    expect(screen.getByText('notes.empty.active.subtitle')).toHaveClass('sm:hidden');
    expect(screen.getByText('notes.empty.active.subtitleWide')).toHaveClass('hidden', 'sm:block');
  });
});

// The Feed says what a search, a label filter or a sort did, once it settles (a11y-ux-shell-5).
describe('NoteContent announcements', () => {
  const feed = [note('a'), note('b'), note('c')];
  type Props = { scope: NoteFeedScope; openNoteId?: string };

  function renderFeed(initial: Partial<Props> = {}) {
    vi.useFakeTimers();
    notesState.notes = feed;
    let props: Props = { scope: { state: 'active' }, ...initial };
    const view = render(<NoteContent {...props} onSelect={vi.fn()} headingRef={createRef()} />);
    const rerender = (next: Partial<Props> = {}) => {
      props = { ...props, ...next };
      view.rerender(<NoteContent {...props} onSelect={vi.fn()} headingRef={createRef()} />);
    };
    const wait = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    return { status: () => screen.getByRole('status'), rerender, wait };
  }

  afterEach(() => vi.useRealTimers());

  it('says nothing on mount', () => {
    const { status, wait } = renderFeed();
    wait(FEED_ANNOUNCE_DELAY_MS * 2);

    expect(status()).toBeEmptyDOMElement();
  });

  it('counts the matches once the typing settles', () => {
    const { status, rerender, wait } = renderFeed();

    notesState.query = 'g';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS / 2);
    notesState.query = 'gi';
    notesState.notes = [note('a')];
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS - 1);
    expect(status()).toBeEmptyDOMElement();

    wait(1);
    expect(status()).toHaveTextContent('notes.announce.count {"count":1}');
  });

  it('empties the region on the next change, so the same count is heard again', () => {
    const { status, rerender, wait } = renderFeed();
    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    notesState.query = 'gif';
    rerender();
    expect(status()).toBeEmptyDOMElement();
    wait(FEED_ANNOUNCE_DELAY_MS);
    expect(status()).toHaveTextContent('notes.announce.count {"count":3}');
  });

  it("says a filter that leaves nothing in the empty state's words", () => {
    const { status, rerender, wait } = renderFeed();

    notesState.tags = ['tag-1'];
    notesState.notes = [];
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    expect(status()).toHaveTextContent('notes.empty.filtered.title');
  });

  it('names the sort and its order after a sort', () => {
    const { status, rerender, wait } = renderFeed();

    notesState.sort = 'title';
    notesState.dir = 'asc';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    expect(status()).toHaveTextContent(
      'notes.announce.sorted {"count":3,"field":"notes.sort.field.title","order":"notes.sort.dir.title.asc"}'
    );
  });

  it('says nothing when a sync changes the feed', () => {
    const { status, rerender, wait } = renderFeed();

    notesState.notes = [note('a')];
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS * 2);

    expect(status()).toBeEmptyDOMElement();
  });

  it('stays quiet while a Note is open over the Feed', () => {
    const { status, rerender, wait } = renderFeed({ openNoteId: 'a' });

    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    expect(status()).toBeEmptyDOMElement();
  });

  it('says nothing when the next view drops the search', () => {
    const { status, rerender, wait } = renderFeed({ scope: { state: 'active', tagId: 'tag-a' } });
    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    notesState.query = '';
    rerender({ scope: { state: 'active', tagId: 'tag-b' } });
    expect(status()).toBeEmptyDOMElement();
    wait(FEED_ANNOUNCE_DELAY_MS * 2);
    expect(status()).toBeEmptyDOMElement();
  });

  it('waits again when the search returns to what was last said', () => {
    const { status, rerender, wait } = renderFeed();
    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    notesState.query = 'gix';
    rerender();
    notesState.query = 'gi';
    rerender();
    expect(status()).toBeEmptyDOMElement();
    wait(FEED_ANNOUNCE_DELAY_MS);
    expect(status()).toHaveTextContent('notes.announce.count {"count":3}');
  });

  it('drops a change made under an open Note, even if the Note closes before it settles', () => {
    const { status, rerender, wait } = renderFeed({ openNoteId: 'a' });
    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS / 2);
    rerender({ openNoteId: undefined });
    wait(FEED_ANNOUNCE_DELAY_MS * 2);

    expect(status()).toBeEmptyDOMElement();
  });

  it('ignores a space the search does not search on', () => {
    const { status, rerender, wait } = renderFeed();
    notesState.query = 'gi';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    notesState.query = 'gi ';
    rerender();
    expect(status()).toHaveTextContent('notes.announce.count {"count":3}');
  });

  it("says an emptied view in its own empty state's words", () => {
    const { status, rerender, wait } = renderFeed({ scope: { state: 'trashed' } });
    notesState.notes = [];
    notesState.sort = 'title';
    rerender();
    wait(FEED_ANNOUNCE_DELAY_MS);

    expect(status()).toHaveTextContent('notes.empty.trashed.title');
  });
});
