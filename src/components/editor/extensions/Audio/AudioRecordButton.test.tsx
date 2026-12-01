import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CloseMenuProvider } from '@/components/ui/ActionButton.tsx';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AudioRecordButton } from './AudioRecordButton';
import { createAudioCaptureCoordinator } from './audioCapture';

function makeEditor() {
  const capture = createAudioCaptureCoordinator();
  return { capture, editor: { storage: { audioAttachment: { capture } } } as never };
}

const getDeps = () => ({ t: (k: string) => k }) as never;

describe('AudioRecordButton', () => {
  beforeEach(() => {
    // jsdom has neither; without them the button is rightly disabled.
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn() },
    });
    vi.stubGlobal('MediaRecorder', class {});
  });

  it('asks the coordinator to record; it does not own a recorder', async () => {
    const { editor, capture } = makeEditor();
    const start = vi.fn();
    capture.registerRecorder(start);
    render(
      <TooltipProvider>
        <AudioRecordButton editor={editor} getDeps={getDeps} tooltip="Record" />
      </TooltipProvider>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Record' }));

    expect(start).toHaveBeenCalledTimes(1);
  });

  // Unavailable, not `disabled`: a press that disabled it threw focus out of the toolbar.
  it('is unavailable while a take is running, and keeps focus', async () => {
    const { editor, capture } = makeEditor();
    const start = vi.fn();
    capture.registerRecorder(start);
    capture.setRecording(true);
    render(
      <TooltipProvider>
        <AudioRecordButton editor={editor} getDeps={getDeps} tooltip="Record" />
      </TooltipProvider>
    );
    const button = screen.getByRole('button', { name: 'Record' });

    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    await userEvent.click(button);
    expect(start).not.toHaveBeenCalled();
  });

  // The modal menu's focus trap would otherwise pull focus back from Stop.
  it('closes the family menu it sits in as it asks for a take', async () => {
    const { editor, capture } = makeEditor();
    const start = vi.fn();
    const closeMenu = vi.fn();
    capture.registerRecorder(start);
    render(
      <TooltipProvider>
        <CloseMenuProvider value={closeMenu}>
          <AudioRecordButton editor={editor} getDeps={getDeps} tooltip="Record" />
        </CloseMenuProvider>
      </TooltipProvider>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Record' }));

    expect(closeMenu).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);
  });
});
