import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { AttachmentError } from '@/lib/attachments.ts';
import { setViewport } from '@/test/viewport.ts';
import { AudioRecorderHost } from './AudioRecorderHost';
import { createAudioCaptureCoordinator } from './audioCapture';
import type { AudioRecorder } from './useAudioRecorder';

const recorder: AudioRecorder = {
  status: 'idle',
  elapsedMs: 0,
  error: null,
  supported: true,
  stream: null,
  start: vi.fn(async () => {}),
  stop: vi.fn(async () => null),
  cancel: vi.fn(),
};

vi.mock('./useAudioRecorder', () => ({ useAudioRecorder: () => recorder }));
vi.mock('./RecordingWaveform', () => ({ RecordingWaveform: () => null }));
vi.mock('sonner', () => ({ toast: vi.fn() }));

const t = (key: string) => key;

function makeEditor() {
  const capture = createAudioCaptureCoordinator();
  const chain = { focus: () => chain, insertAudioAttachment: () => chain, run: vi.fn() };
  const commands = { focus: vi.fn() };
  const view = { dom: document.createElement('div') };
  return {
    capture,
    commands,
    editor: {
      storage: { audioAttachment: { capture } },
      chain: () => chain,
      commands,
      view,
    } as never,
  };
}

const getDeps = () =>
  ({
    t,
    getNoteId: async () => 'note-1',
    createAttachment: vi.fn(async () => ({ id: 'att-1' })),
    onError: vi.fn(),
  }) as never;

describe('AudioRecorderHost', () => {
  beforeEach(() => {
    recorder.status = 'idle';
    vi.mocked(recorder.start).mockClear();
    vi.mocked(toast).mockClear();
    (recorder as { error: string | null }).error = null;
  });

  it('answers a recording request made before it mounted', () => {
    const { editor, capture } = makeEditor();
    capture.requestRecording();

    render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);

    expect(recorder.start).toHaveBeenCalledTimes(1);
  });

  it('answers a request made after it mounted', () => {
    const { editor, capture } = makeEditor();
    render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);

    capture.requestRecording();

    expect(recorder.start).toHaveBeenCalledTimes(1);
  });

  it('shows nothing while idle and the take controls while recording', () => {
    const { editor } = makeEditor();
    const { rerender } = render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);
    expect(screen.queryByRole('button', { name: 'editor.audio.stop' })).not.toBeInTheDocument();

    recorder.status = 'recording';
    rerender(<AudioRecorderHost editor={editor} getDeps={getDeps} />);

    expect(screen.getByRole('button', { name: 'editor.audio.stop' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'editor.audio.cancel' })).toBeVisible();
  });

  it('publishes the recording status to the coordinator', () => {
    const { editor, capture } = makeEditor();
    const { rerender } = render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);
    expect(capture.isRecording()).toBe(false);

    recorder.status = 'recording';
    rerender(<AudioRecorderHost editor={editor} getDeps={getDeps} />);

    expect(capture.isRecording()).toBe(true);
  });

  it('cancels the take from its Cancel control', async () => {
    const { editor } = makeEditor();
    recorder.status = 'recording';
    render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);

    await userEvent.click(screen.getByRole('button', { name: 'editor.audio.cancel' }));

    expect(recorder.cancel).toHaveBeenCalled();
  });

  it('toasts a recorder error once, however often the deps getter changes identity', () => {
    const { editor } = makeEditor();
    recorder.status = 'error';
    (recorder as { error: string | null }).error = 'failed';
    const { rerender } = render(<AudioRecorderHost editor={editor} getDeps={getDeps} />);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('editor.audio.errors.failed');

    // A parent that passes a fresh arrow function each render must not re-fire the toast.
    rerender(<AudioRecorderHost editor={editor} getDeps={() => getDeps()} />);
    rerender(<AudioRecorderHost editor={editor} getDeps={() => getDeps()} />);

    expect(toast).toHaveBeenCalledTimes(1);
  });

  it('reports a take the validator rejects by its code, not as a generic failure', async () => {
    const { editor } = makeEditor();
    recorder.status = 'recording';
    vi.mocked(recorder.stop).mockResolvedValueOnce({
      blob: new Blob(['x']),
      mime: 'audio/webm',
      durationMs: 1000,
    });
    const deps = getDeps() as { createAttachment: Mock; onError: Mock };
    deps.createAttachment.mockRejectedValueOnce(new AttachmentError('too-large'));
    render(<AudioRecorderHost editor={editor} getDeps={() => deps as never} />);

    await userEvent.click(screen.getByRole('button', { name: 'editor.audio.stop' }));

    expect(deps.onError).toHaveBeenCalledWith('too-large', 'audio');
  });

  // A keyboard or screen reader user was not told the take began, and lost focus twice.
  describe('focus', () => {
    afterEach(() => vi.restoreAllMocks());

    function startTakeFrom(opener: HTMLElement) {
      const made = makeEditor();
      document.body.append(opener);
      opener.focus();
      const view = render(<AudioRecorderHost editor={made.editor} getDeps={getDeps} />);
      recorder.status = 'recording';
      view.rerender(<AudioRecorderHost editor={made.editor} getDeps={getDeps} />);
      return made;
    }

    function button(name: string) {
      const element = document.createElement('button');
      element.textContent = name;
      return element;
    }

    it('moves to Stop when a take starts', () => {
      startTakeFrom(button('Record'));

      expect(screen.getByRole('button', { name: 'editor.audio.stop' })).toHaveFocus();
    });

    it('goes back to where it was when the take is cancelled', async () => {
      const record = button('Record');
      const { commands } = startTakeFrom(record);

      await userEvent.click(screen.getByRole('button', { name: 'editor.audio.cancel' }));

      expect(record).toHaveFocus();
      expect(commands.focus).not.toHaveBeenCalled();
      record.remove();
    });

    it('goes to the text when what it came from is gone', async () => {
      const record = button('Record');
      const { commands } = startTakeFrom(record);
      record.remove();

      await userEvent.click(screen.getByRole('button', { name: 'editor.audio.cancel' }));

      expect(commands.focus).toHaveBeenCalled();
    });

    it.each([
      ['with a keyboard, to the text where the clip lands', 1024, 'text'],
      ['on touch, back where it was, so no software keyboard rises', 390, 'opener'],
    ])('goes, as Stop is pressed, %s', async (_case, width, target) => {
      setViewport(width);
      let finish: (value: null) => void = () => {};
      vi.mocked(recorder.stop).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      const record = button('Record');
      const { commands } = startTakeFrom(record);

      await userEvent.click(screen.getByRole('button', { name: 'editor.audio.stop' }));

      if (target === 'text') expect(commands.focus).toHaveBeenCalled();
      else expect(record).toHaveFocus();
      finish(null);
      record.remove();
    });
  });
});
