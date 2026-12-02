import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_STORAGE_KEY } from '@/context/PreferencesProvider.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const motion = { reduced: false };
vi.mock('@/hooks/useReducedMotion.ts', () => ({
  useReducedMotion: () => motion.reduced,
}));

const view = { phone: false, roomToTurn: true };
vi.mock('@/hooks/use-mobile.tsx', () => ({
  useIsMobile: () => view.phone,
}));
// jsdom measures nothing, so the real hook always leaves room to turn.
vi.mock('./useStartsThatFit.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./useStartsThatFit.ts')>();
  return {
    ...real,
    useStartsThatFit: (...args: Parameters<typeof real.useStartsThatFit>) => ({
      ...real.useStartsThatFit(...args),
      rotate: view.roomToTurn,
    }),
  };
});

let DesktopCaptureBar: typeof import('./DesktopCaptureBar.tsx').DesktopCaptureBar;
let PreferencesProvider: typeof import('@/context/PreferencesProvider.tsx').PreferencesProvider;

// The prompt's one round is module state for the page load, so every test starts a fresh load;
// the provider has to come from the same module graph as the bar.
beforeEach(async () => {
  vi.resetModules();
  ({ DesktopCaptureBar } = await import('./DesktopCaptureBar.tsx'));
  ({ PreferencesProvider } = await import('@/context/PreferencesProvider.tsx'));
});

beforeEach(() => {
  // Only the rotation's interval. The bar now reads the preferences store, and
  // faking the whole clock stalls Dexie's async read so hydration never lands.
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  motion.reduced = false;
  view.phone = false;
  view.roomToTurn = true;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

function stubPointer(fine: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('pointer: fine') && fine,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  );
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PreferencesProvider>{children}</PreferencesProvider>
);

// The MotionValue writes glyphs outside React on rAF, so a fake clock only ever sees them
// mid-string. `data-prompt` is the rotation's contract; the reveal is Motion's business.
const promptKey = () => screen.getByTestId('capture-prompt').getAttribute('data-prompt');

describe('DesktopCaptureBar', () => {
  it('cycles the prompt over time', () => {
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    expect(promptKey()).toBe('notes.placeholders.default');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.thought');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.todo');
  });

  // The motion stays short (WCAG 2.2.2) and stops on the copy that matches the button's name.
  it('makes one round, then rests on the resting copy', () => {
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });

    act(() => {
      vi.advanceTimersByTime(4 * 5000);
    });
    expect(promptKey()).toBe('notes.placeholders.remember');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');
  });

  it('rests from the start when Home is shown again on the same page load', () => {
    const { unmount } = render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    unmount();

    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');
  });

  it.each([
    ['under reduced motion', () => (motion.reduced = true)],
    ['on a phone, where the bar is hidden', () => (view.phone = true)],
    ['on a bar too narrow to turn', () => (view.roomToTurn = false)],
  ])('leaves the round for a later mount when the first one rests %s', (_case, rest) => {
    rest();
    const { unmount } = render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');
    unmount();

    motion.reduced = false;
    view.phone = false;
    view.roomToTurn = true;
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.thought');
  });

  // The measurement lands after the first commit, which briefly lets a narrow bar turn.
  it('leaves the round for a later mount when the bar stops turning before its first turn', () => {
    const { rerender, unmount } = render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    view.roomToTurn = false;
    rerender(<DesktopCaptureBar onStart={vi.fn()} />);
    unmount();

    view.roomToTurn = true;
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.thought');
  });

  it('holds the round while the page is in the background', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');

    hidden.mockReturnValue(false);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(promptKey()).toBe('notes.placeholders.thought');
  });

  // Translations arrive over HTTP, so on a cold load the resting copy changes
  // from its raw key to real words before any rotation has fired. That change
  // must not read as the user watching their own label being typed.
  it('presents the resting copy whole, before the first rotation', () => {
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    expect(screen.getByTestId('capture-prompt')).toHaveTextContent('notes.placeholders.default');
  });

  it('pins the prompt to the resting copy under reduced motion', () => {
    motion.reduced = true;
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(promptKey()).toBe('notes.placeholders.default');
  });

  // The visible prompt renames itself; the accessible name must not.
  it('keeps one stable accessible name regardless of the rotation', () => {
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    const trigger = screen.getByRole('button', { name: 'notes.createPlaceholder' });

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(trigger).toHaveAccessibleName('notes.createPlaceholder');
  });

  it('opens a blank draft from the bar itself', () => {
    const onStart = vi.fn();
    render(<DesktopCaptureBar onStart={onStart} />, { wrapper });

    screen.getByRole('button', { name: 'notes.createPlaceholder' }).click();
    expect(onStart).toHaveBeenCalledWith();
  });

  it('opens the picker inside the click and starts with the chosen files', async () => {
    // The contract is `useStartPicker`'s; this pins only that the bar goes through it.
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onStart = vi.fn();
    render(<DesktopCaptureBar onStart={onStart} />, { wrapper });
    const input = screen.getByTestId('start-picker') as HTMLInputElement;
    const click = vi.spyOn(input, 'click');

    await user.click(screen.getByRole('button', { name: 'notes.capture.picture' }));

    expect(click).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();

    const file = new File(['x'], 'a.png', { type: 'image/png' });
    await user.upload(input, file);

    expect(onStart).toHaveBeenCalledWith({ kind: 'files', files: [file], attachment: 'image' });
  });

  it('names and shows the new-note key to a fine pointer', () => {
    stubPointer(true);
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    const trigger = screen.getByRole('button', { name: 'notes.createPlaceholder' });

    expect(trigger).toHaveAttribute('aria-keyshortcuts', 'N');
    expect(trigger.querySelector('kbd')).toHaveTextContent('N');
  });

  // ADR 0016: a phone held sideways gets this bar, but no key to press.
  it('names the key but draws no hint for a coarse pointer', () => {
    stubPointer(false);
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    const trigger = screen.getByRole('button', { name: 'notes.createPlaceholder' });

    expect(trigger).toHaveAttribute('aria-keyshortcuts', 'N');
    expect(trigger.querySelector('kbd')).toBeNull();
  });

  it('drops the hint while the key is off', () => {
    stubPointer(true);
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ version: 2, shortcuts: { 'new-note': null } })
    );
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    const trigger = screen.getByRole('button', { name: 'notes.createPlaceholder' });

    expect(trigger).not.toHaveAttribute('aria-keyshortcuts');
    expect(trigger.querySelector('kbd')).toBeNull();
  });

  it.each([
    ['a single key', 'j', 'J', 'J'],
    ['a combination', 'Mod-Alt-n', 'Control+Alt+N', 'Ctrl + Alt + N'],
  ])('names and shows %s the user chose', (_label, combo, aria, shown) => {
    stubPointer(true);
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ version: 2, shortcuts: { 'new-note': combo } })
    );
    render(<DesktopCaptureBar onStart={vi.fn()} />, { wrapper });
    const trigger = screen.getByRole('button', { name: 'notes.createPlaceholder' });

    expect(trigger).toHaveAttribute('aria-keyshortcuts', aria);
    expect(trigger.querySelector('kbd')).toHaveTextContent(shown);
  });
});
