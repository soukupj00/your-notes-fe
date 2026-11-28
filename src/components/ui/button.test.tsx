import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './button.tsx';
import { Dialog, DialogTrigger } from './dialog.tsx';

describe('Button', () => {
  it.each([
    ['true', true],
    ['the string "true"', 'true' as const],
  ])('refuses a press when aria-disabled is %s, and stays focusable', async (_, value) => {
    const onClick = vi.fn();
    render(
      <Button aria-disabled={value} onClick={onClick}>
        Sync now
      </Button>
    );
    const button = screen.getByRole('button', { name: 'Sync now' });

    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard('{Enter}');

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it.each([false, undefined])('passes a press through when aria-disabled is %s', async (value) => {
    const onClick = vi.fn();
    render(
      <Button aria-disabled={value} onClick={onClick}>
        Sync now
      </Button>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps a refused click from its ancestors', async () => {
    const onRowClick = vi.fn();
    render(
      // biome-ignore lint/a11y/noStaticElementInteractions: a stand-in for any ancestor listening
      // biome-ignore lint/a11y/useKeyWithClickEvents: as above
      <div onClick={onRowClick}>
        <Button aria-disabled>Remove</Button>
      </div>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('does not submit its form while aria-disabled', () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" aria-disabled>
          Sign in
        </Button>
      </form>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('holds back a trigger it is the child of', async () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button aria-disabled>Empty trash</Button>
        </DialogTrigger>
      </Dialog>
    );

    await userEvent.click(screen.getByRole('button', { name: 'Empty trash' }));

    expect(screen.getByRole('button', { name: 'Empty trash' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });
});
