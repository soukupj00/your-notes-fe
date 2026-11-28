import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Attachment } from '@/models.ts';
import { liveRow } from '@/test/liveRow.ts';
import { AudioNodeView } from './AudioNodeView';
import { createAudioAutoplayCoordinator } from './audioAutoplay';

beforeEach(() => {
  let n = 0;
  globalThis.URL.createObjectURL = vi.fn(() => `blob:mock/${n++}`);
  globalThis.URL.revokeObjectURL = vi.fn();
  // jsdom's HTMLMediaElement.play/pause are not implemented.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function att(): Attachment {
  const now = new Date().toISOString();
  return {
    id: 'a1',
    noteId: 'n1',
    kind: 'audio',
    mime: 'audio/webm',
    blob: new Blob(['x']),
    name: 'memo.webm',
    duration: 14,
    createdAt: now,
    updatedAt: now,
  };
}
/** Shows the values a key was given, so a test sees what a name interpolated. */
const withValues = (k: string, o?: Record<string, unknown>) =>
  [k, ...Object.values(o ?? {})].join(' ');

function props(
  get: (i: string) => Promise<Attachment | undefined>,
  opts: { isEditable?: boolean; deleteNode?: () => void; t?: typeof withValues } = {}
) {
  const watchAttachment = liveRow(get);
  return {
    node: { attrs: { attachmentId: 'a1' } },
    editor: {
      isEditable: opts.isEditable ?? true,
      storage: { audioAttachment: { autoplay: createAudioAutoplayCoordinator() } },
    },
    deleteNode: opts.deleteNode ?? vi.fn(),
    extension: {
      options: { getDeps: () => ({ watchAttachment, t: opts.t ?? ((k: string) => k) }) },
    },
  } as unknown as Parameters<typeof AudioNodeView>[0];
}

describe('AudioNodeView', () => {
  // Three clips in a Note were three "Play", "Seek" and "Delete audio".
  it("names every control by the clip's name", async () => {
    render(<AudioNodeView {...props(async () => att(), { t: withValues })} />);

    await screen.findByRole('button', { name: 'editor.audio.play memo.webm' });
    expect(screen.getByRole('slider', { name: 'editor.audio.seek memo.webm' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'editor.audio.delete memo.webm' })
    ).toBeInTheDocument();
  });

  it('resolves the blob into the audio element src and exposes a play control', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    const play = await screen.findByRole('button', { name: /play/i });
    expect(play).toBeInTheDocument();
    const audio = document.querySelector('audio');
    await waitFor(() =>
      expect(audio).toHaveAttribute('src', expect.stringContaining('blob:mock/'))
    );
  });

  it('offers no empty captions track', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    expect(document.querySelector('audio track')).toBeNull();
  });

  it('toggles play/pause on click', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    const btn = await screen.findByRole('button', { name: /play/i });
    await userEvent.click(btn);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('reflects native play and pause events in the control', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    const audio = document.querySelector('audio') as HTMLAudioElement;

    fireEvent(audio, new Event('play'));
    expect(await screen.findByRole('button', { name: /pause/i })).toBeInTheDocument();

    fireEvent(audio, new Event('pause'));
    expect(await screen.findByRole('button', { name: /play/i })).toBeInTheDocument();
  });

  it('shows an unavailable state when the row is missing', async () => {
    render(<AudioNodeView {...props(async () => undefined)} />);
    expect(await screen.findByText('editor.audio.unavailable')).toBeInTheDocument();
  });

  // Regression: the media listeners must attach once the hidden <audio> mounts
  // (state resolves ready AFTER first commit), not only on first render.
  it('advances the scrubber and total time from media events after the element mounts', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    const audio = document.querySelector('audio') as HTMLAudioElement;

    Object.defineProperty(audio, 'duration', { value: 30, configurable: true });
    fireEvent(audio, new Event('loadedmetadata'));
    Object.defineProperty(audio, 'currentTime', { value: 6, configurable: true });
    fireEvent(audio, new Event('timeupdate'));

    await waitFor(() => expect(screen.getByText(/0:06\s*\/\s*0:30/)).toBeInTheDocument());
  });

  // A screen reader read the raw value, "6", while the row showed "0:06 / 0:30".
  it('says the slider position in the clock the row shows', async () => {
    render(<AudioNodeView {...props(async () => att(), { t: withValues })} />);
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    const audio = document.querySelector('audio') as HTMLAudioElement;

    Object.defineProperty(audio, 'duration', { value: 30, configurable: true });
    fireEvent(audio, new Event('loadedmetadata'));
    Object.defineProperty(audio, 'currentTime', { value: 6.4, configurable: true });
    fireEvent(audio, new Event('timeupdate'));

    await waitFor(() =>
      expect(screen.getByRole('slider')).toHaveAttribute(
        'aria-valuetext',
        'editor.audio.position 0:06 0:30'
      )
    );
  });

  it('confirms before deleting: clicking trash then Remove calls deleteNode once', async () => {
    const deleteNode = vi.fn();
    render(<AudioNodeView {...props(async () => att(), { deleteNode })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'editor.audio.delete' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'attachments.confirmDelete.confirm' })
    );
    expect(deleteNode).toHaveBeenCalledTimes(1);
  });

  it('does not delete when the confirm dialog is cancelled', async () => {
    const deleteNode = vi.fn();
    render(<AudioNodeView {...props(async () => att(), { deleteNode })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'editor.audio.delete' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'attachments.confirmDelete.cancel' })
    );
    expect(deleteNode).not.toHaveBeenCalled();
  });

  it('removes the node from the unavailable state too', async () => {
    const deleteNode = vi.fn();
    render(<AudioNodeView {...props(async () => undefined, { deleteNode })} />);
    // Let the state settle into 'missing' so we click the unavailable-state
    // button, not the loading-state one that unmounts underneath it.
    await screen.findByText('editor.audio.unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'editor.audio.delete' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'attachments.confirmDelete.confirm' })
    );
    expect(deleteNode).toHaveBeenCalledTimes(1);
  });

  it('hides the delete button when the editor is read-only', async () => {
    render(<AudioNodeView {...props(async () => att(), { isEditable: false })} />);
    await screen.findByRole('button', { name: /play/i });
    expect(screen.queryByRole('button', { name: 'editor.audio.delete' })).not.toBeInTheDocument();
  });

  type MockEditor = {
    isEditable: boolean;
    storage: { audioAttachment: { autoplay: ReturnType<typeof createAudioAutoplayCoordinator> } };
  };

  // Race direction 1: the editor's doc scan requests this attachment BEFORE
  // its media element becomes ready.
  it('plays a pending autoplay request once its element becomes ready', async () => {
    const autoplay = createAudioAutoplayCoordinator();
    autoplay.requestAutoplay('a1');
    const editor: MockEditor = { isEditable: true, storage: { audioAttachment: { autoplay } } };
    render(
      <AudioNodeView
        {...({
          ...props(async () => att()),
          editor,
        } as Parameters<typeof AudioNodeView>[0])}
      />
    );
    await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
    fireEvent(document.querySelector('audio') as HTMLAudioElement, new Event('play'));
    expect(await screen.findByRole('button', { name: /pause/i })).toBeInTheDocument();
  });

  // Race direction 2: this element is already ready by the time the editor's
  // doc scan requests autoplay.
  it('plays when autoplay is requested after its element becomes ready', async () => {
    const autoplay = createAudioAutoplayCoordinator();
    const editor: MockEditor = { isEditable: true, storage: { audioAttachment: { autoplay } } };
    render(
      <AudioNodeView
        {...({
          ...props(async () => att()),
          editor,
        } as Parameters<typeof AudioNodeView>[0])}
      />
    );
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());

    autoplay.requestAutoplay('a1');

    await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
  });

  it('unregisters from autoplay coordination on unmount', async () => {
    const autoplay = createAudioAutoplayCoordinator();
    const editor: MockEditor = { isEditable: true, storage: { audioAttachment: { autoplay } } };
    const { unmount } = render(
      <AudioNodeView
        {...({
          ...props(async () => att()),
          editor,
        } as Parameters<typeof AudioNodeView>[0])}
      />
    );
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    unmount();
    vi.mocked(HTMLMediaElement.prototype.play).mockClear();

    autoplay.requestAutoplay('a1');

    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });

  it('flips the button back to play when playback ends', async () => {
    render(<AudioNodeView {...props(async () => att())} />);
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull());
    const btn = screen.getByRole('button', { name: /play/i });
    await userEvent.click(btn);

    const audio = document.querySelector('audio') as HTMLAudioElement;
    fireEvent(audio, new Event('play'));
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();

    fireEvent(audio, new Event('ended'));

    expect(await screen.findByRole('button', { name: /play/i })).toBeInTheDocument();
  });
});
