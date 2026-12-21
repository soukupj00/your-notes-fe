import { render as rtlRender, waitFor } from '@testing-library/react';
import { createRef, type ReactElement } from 'react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip.tsx';
import { PreferencesProvider } from '@/context/PreferencesProvider.tsx';
import { taskListMarkup } from '@/lib/body.ts';
import { renderInRouter } from '@/test/renderInRouter.tsx';
import { withStore } from '@/test/store.tsx';
import { setViewport } from '@/test/viewport.ts';
import { Editor, type EditorHandle } from './editor.tsx';
import { insertFiles } from './extensions/attachments/insert';

// The toolbar reads the stored Layouts (empty, so the defaults) and attachments go
// through the Local Store, so every render needs both providers.
const render = (ui: ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => withStore(<PreferencesProvider>{children}</PreferencesProvider>),
  });

const t = vi.hoisted(() => vi.fn((key: string, _options?: object) => key));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }));

vi.mock('sonner', () => ({ toast: vi.fn() }));

// editor.tsx registers createExcalidraw, which statically imports the real
// canvas lib - unmocked, it crashes under jsdom (no canvas.getContext()).
vi.mock('@excalidraw/excalidraw', () => ({ Excalidraw: () => null, exportToSvg: vi.fn() }));

// The insert path is its own suite; here only that the editor hands it the
// files it was opened with.
vi.mock('./extensions/attachments/insert', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./extensions/attachments/insert')>()),
  insertFiles: vi.fn(async () => {}),
}));

describe('Editor focus', () => {
  // TipTap alone moves focus a frame later, and a key typed in that frame lands in the field
  // that still has it (the title, after its Enter).
  it('takes focus in the same tick it is asked to', async () => {
    const ref = createRef<EditorHandle>();
    const { container } = render(<Editor ref={ref} content="<p>world</p>" getNoteId={vi.fn()} />);
    await waitFor(() => expect(ref.current?.getEditor()).toBeTruthy());

    ref.current?.focus('start');

    expect(document.activeElement).toBe(container.querySelector('.tiptap'));
    expect(ref.current?.getEditor()?.state.selection.from).toBe(1);
  });
});

describe('Editor body', () => {
  // A Body with text has no placeholder to stand in for a name.
  it('is a multiline textbox named Note', async () => {
    const { findByRole } = render(<Editor content="<p>milk</p>" getNoteId={vi.fn()} />);

    const body = await findByRole('textbox', { name: 'editor.body' });
    expect(body).toHaveAttribute('aria-multiline', 'true');
  });

  // Upstream's fallback is "Task item checkbox for …", in English whatever the language.
  it('names each checklist box by its item, through the app language', async () => {
    const content = taskListMarkup([
      ['Eggs', false],
      ['', false],
    ]);
    const { findByRole } = render(<Editor content={content} getNoteId={vi.fn()} />);

    await findByRole('checkbox', { name: 'Eggs' });
    await findByRole('checkbox', { name: 'editor.taskItem.empty' });
  });

  it('names a row of several paragraphs with spaces between, and a row of spaces as empty', async () => {
    const row = (inner: string) => `<li data-type="taskItem" data-checked="false">${inner}</li>`;
    const content = `<ul data-type="taskList">${row('<p>Buy milk</p><p>and eggs</p>')}${row('<p>  </p>')}</ul>`;
    const { findByRole } = render(<Editor content={content} getNoteId={vi.fn()} />);

    await findByRole('checkbox', { name: 'Buy milk and eggs' });
    await findByRole('checkbox', { name: 'editor.taskItem.empty' });
  });
});

describe('Editor content syncing', () => {
  // `content` is read once, at creation, so every later body must arrive through
  // the setContent effect, or opening an existing note shows a blank editor.
  it('applies a body that arrives after mount, not just the one seeded at creation', async () => {
    const { container, rerender } = render(<Editor content="" getNoteId={vi.fn()} />);

    rerender(<Editor content="<p>loaded later</p>" getNoteId={vi.fn()} />);

    await waitFor(() =>
      expect(container.querySelector('.tiptap')?.textContent).toContain('loaded later')
    );
  });

  it('keeps applying later changes, so an external edit is not a one-shot', async () => {
    const { container, rerender } = render(<Editor content="" getNoteId={vi.fn()} />);

    rerender(<Editor content="<p>first</p>" getNoteId={vi.fn()} />);
    await waitFor(() => expect(container.querySelector('.tiptap')?.textContent).toContain('first'));

    rerender(<Editor content="<p>second</p>" getNoteId={vi.fn()} />);
    await waitFor(() =>
      expect(container.querySelector('.tiptap')?.textContent).toContain('second')
    );
  });

  // A Note as it opened is not an edit: Undo must never take it away, and the Draft must not
  // save it back as a change.
  it.each([
    ['an empty new Note', '', ''],
    ['a Body that arrives after mount', '<p>Body typed by hand.</p>', 'Body typed by hand.'],
  ])('opens %s with nothing to undo and no update', async (_case, body, text) => {
    const ref = createRef<EditorHandle>();
    const onUpdate = vi.fn();
    const { container, rerender } = render(
      <Editor ref={ref} content="" onUpdate={onUpdate} getNoteId={vi.fn()} />
    );
    await waitFor(() => expect(ref.current?.getEditor()).toBeTruthy());

    rerender(<Editor ref={ref} content={body} onUpdate={onUpdate} getNoteId={vi.fn()} />);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(container.querySelector('.tiptap')?.textContent).toBe(text);
    expect(ref.current?.getEditor()?.can().undo()).toBe(false);
    expect(onUpdate).not.toHaveBeenCalled();
  });
});

describe('Editor autoplay-on-open', () => {
  it('scans the doc after a later setContent applies the loaded body, not just at mount', async () => {
    // Mirrors NoteEditorDialog opening an existing note: an empty seeded body,
    // then the loaded one through the `content` prop.
    const ref = createRef<EditorHandle>();
    const { rerender } = render(
      <Editor ref={ref} content="" intent={{ kind: 'play' }} getNoteId={vi.fn()} />
    );

    const play = vi.fn();
    const editor = ref.current?.getEditor();
    if (!editor) throw new Error('editor not initialised');
    editor.storage.audioAttachment.autoplay.registerReadyAudio('au1', play);

    rerender(
      <Editor
        ref={ref}
        content='<p>hi</p><audio data-attachment-id="au1"></audio>'
        intent={{ kind: 'play' }}
        getNoteId={vi.fn()}
      />
    );

    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  });

  it('still autoplays a seeded draft populated at creation (already-working case)', async () => {
    const ref = createRef<EditorHandle>();
    render(
      <Editor
        ref={ref}
        content='<audio data-attachment-id="au2"></audio>'
        intent={{ kind: 'play' }}
        getNoteId={vi.fn()}
      />
    );

    const play = vi.fn();
    const editor = ref.current?.getEditor();
    if (!editor) throw new Error('editor not initialised');
    editor.storage.audioAttachment.autoplay.registerReadyAudio('au2', play);

    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  });

  it('plays immediately via a registered trigger when the attachment is already ready before the scan runs', async () => {
    // The other race direction: the blob (and its ready AudioNodeView) can land
    // before the note body does.
    const ref = createRef<EditorHandle>();
    const { rerender } = render(
      <Editor ref={ref} content="" intent={{ kind: 'play' }} getNoteId={vi.fn()} />
    );

    const trigger = vi.fn();
    const editor = ref.current?.getEditor();
    if (!editor) throw new Error('editor not initialised');
    editor.storage.audioAttachment.autoplay.registerReadyAudio('au1', trigger);

    rerender(
      <Editor
        ref={ref}
        content='<p>hi</p><audio data-attachment-id="au1"></audio>'
        intent={{ kind: 'play' }}
        getNoteId={vi.fn()}
      />
    );

    await waitFor(() => expect(trigger).toHaveBeenCalledTimes(1));
  });
});

describe('Editor auto-capture', () => {
  it('asks the audio recorder to start when opened for a voice note', async () => {
    const ref = createRef<EditorHandle>();
    render(<Editor ref={ref} content="" intent={{ kind: 'record' }} getNoteId={vi.fn()} />);

    const editor = ref.current?.getEditor();
    if (!editor) throw new Error('editor not initialised');
    // The mic button (toolbar) mounts separately, so the request is held for it.
    const start = vi.fn();
    editor.storage.audioAttachment.capture.registerRecorder(start);

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
  });

  it('opens the drawing canvas when opened for a drawing', async () => {
    // The dialog guards a navigation away, so it needs a router around it.
    const { findByRole } = await renderInRouter(
      withStore(
        <PreferencesProvider>
          <Editor content="" intent={{ kind: 'draw' }} getNoteId={vi.fn()} />
        </PreferencesProvider>
      )
    );

    // The shared Excalidraw dialog is the editor's own, so it can be asserted
    // without a toolbar click.
    expect(await findByRole('dialog')).toBeInTheDocument();
  });

  it('inserts the files a picker Start chose, once, when the editor is ready', async () => {
    // The picker itself opened inside the tap on the feed (`useStartPicker`);
    // what reaches the editor is the outcome.
    const files = [new File(['x'], 'a.png', { type: 'image/png' })];
    const { rerender } = render(
      <Editor
        content=""
        intent={{ kind: 'files', files, attachment: 'image' }}
        getNoteId={vi.fn()}
      />
    );

    await waitFor(() => expect(insertFiles).toHaveBeenCalledTimes(1));
    expect(vi.mocked(insertFiles).mock.calls[0][0]).toBe('image');
    expect(vi.mocked(insertFiles).mock.calls[0][2]).toBe(files);

    rerender(
      <Editor
        content="<p>typed</p>"
        intent={{ kind: 'files', files, attachment: 'image' }}
        getNoteId={vi.fn()}
      />
    );
    expect(insertFiles).toHaveBeenCalledTimes(1);
  });

  it('does not start a capture that was never asked for', async () => {
    const ref = createRef<EditorHandle>();
    const { queryByRole } = render(<Editor ref={ref} content="" getNoteId={vi.fn()} />);

    await waitFor(() => expect(ref.current?.getEditor()).toBeTruthy());
    expect(queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Editor attachment errors', () => {
  it("toasts an insert failure in the kind-neutral copy, with the failing kind's cap", async () => {
    const ref = createRef<EditorHandle>();
    render(<Editor ref={ref} content="" getNoteId={vi.fn()} />);
    await waitFor(() => expect(ref.current?.getEditor()).toBeTruthy());
    const video = ref.current
      ?.getEditor()
      ?.extensionManager.extensions.find((e) => e.name === 'videoAttachment');
    if (!video) throw new Error('videoAttachment not registered');

    video.options.getDeps().onError('too-large', 'video');

    expect(t).toHaveBeenCalledWith('editor.attachment.errors.too-large', { max: 100 });
    expect(toast).toHaveBeenCalledWith('editor.attachment.errors.too-large');
  });
});

// The suites above render without `editable`, so they never mount the toolbar.
// The render-loop regression needs the dialog: `NoteEditorDialog.realEditor.test.tsx`.
describe('Editor in editable mode', () => {
  // Which Layout is in effect depends on the pointer as well as the width (ADR 0016),
  // and jsdom answers coarse unless told otherwise.
  beforeEach(() => setViewport(1024));

  it('renders the toolbar buttons the Wide default puts on the bar', async () => {
    const { findByRole } = render(
      <TooltipProvider>
        <Editor editable content="<p>hi</p>" getNoteId={vi.fn()} />
      </TooltipProvider>
    );

    for (const name of [
      'editor.bold.tooltip',
      'editor.link.tooltip',
      'editor.image.tooltip',
      'editor.undo',
    ]) {
      expect(await findByRole('button', { name })).toBeInTheDocument();
    }
  });

  it.each([
    ['align', 'editor.textAlign.left'],
    ['block', 'editor.codeBlock.tooltip'],
  ])('leaves the %s family off the Wide default bar entirely', async (family, leaf) => {
    const { findByRole, queryByRole, queryByTestId } = render(
      <TooltipProvider>
        <Editor editable content="<p>hi</p>" getNoteId={vi.fn()} />
      </TooltipProvider>
    );

    await findByRole('button', { name: 'editor.undo' });
    expect(queryByTestId(`toolbar-family-${family}`)).not.toBeInTheDocument();
    expect(queryByRole('button', { name: leaf })).not.toBeInTheDocument();
  });
});

// Where the sheet pins the bar to the bottom edge, it is also last in the DOM, so Tab and a
// screen reader's swipe meet it where it is drawn.
describe('Editor toolbar reading order', () => {
  it.each([
    ['a phone sheet', 390, true, ['body', 'footer', 'pinned', 'toolbar']],
    ['a phone without the pinned bar', 390, false, ['toolbar', 'body', 'footer']],
    ['a wide window', 1024, true, ['toolbar', 'body', 'footer']],
  ])('on %s', async (_case, width, sticky, expected) => {
    setViewport(width);
    const { findByTestId, queryByTestId, container } = render(
      <TooltipProvider>
        <Editor
          editable
          content="<p>hi</p>"
          getNoteId={vi.fn()}
          stickyToolbarOnMobile={sticky}
          footer={<div data-testid="footer" />}
          pinnedFooter={<div data-testid="pinned" />}
        />
      </TooltipProvider>
    );

    const parts = {
      toolbar: await findByTestId('editor-toolbar'),
      body: container.querySelector('.tiptap') as Element,
      footer: await findByTestId('footer'),
      pinned: queryByTestId('pinned'),
    };
    const inDomOrder = Object.entries(parts)
      .filter((part): part is [string, Element] => part[1] !== null)
      .sort(([, a], [, b]) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
      )
      .map(([name]) => name);
    expect(inDomOrder).toEqual(expected);
  });

  // A remount would close whatever the bar has open, a Link being typed among them.
  it('moves the same bar across the breakpoint rather than remounting it', async () => {
    setViewport(1024);
    const getNoteId = vi.fn();
    // A new element each time: the same one would let React skip the render.
    const ui = () => (
      <TooltipProvider>
        <Editor editable content="<p>hi</p>" getNoteId={getNoteId} stickyToolbarOnMobile />
      </TooltipProvider>
    );
    const { findByTestId, rerender, getByTestId } = render(ui());
    const wide = await findByTestId('editor-toolbar');

    setViewport(390);
    rerender(ui());

    expect(getByTestId('editor-toolbar')).toBe(wide);
    expect(wide.parentElement).toHaveClass('sticky');
  });
});
