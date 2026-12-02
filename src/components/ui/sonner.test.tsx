import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { Toaster } from './sonner.tsx';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('Toaster', () => {
  // Sonner's Alt+T is Option+T on a Mac, which types a character there.
  it.each([
    ['Alt+T', { altKey: true, code: 'KeyT', key: '†' }],
    ['a plain key', { code: 'KeyA', key: 'a' }],
  ])('leaves focus where it is on %s', async (_name, keys) => {
    render(<Toaster />);
    act(() => void toast('Saved'));
    await screen.findByText('Saved');

    fireEvent.keyDown(document, keys);

    expect(document.activeElement).toBe(document.body);
  });

  it('sets toasts in the app font, not Sonner’s own system stack', async () => {
    render(<Toaster />);
    act(() => void toast('Saved'));
    await screen.findByText('Saved');

    expect(document.querySelector<HTMLElement>('[data-sonner-toaster]')?.style.fontFamily).toBe(
      'var(--font-sans)'
    );
  });

  it('gives every toast a close button, named in the app’s language', async () => {
    render(<Toaster />);
    act(() => void toast('Saved'));

    expect(await screen.findByRole('button', { name: 'toast.close' })).toBeInTheDocument();
  });
});
