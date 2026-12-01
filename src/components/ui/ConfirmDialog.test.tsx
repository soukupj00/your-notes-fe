import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

/** A dialog with no trigger of its own, opened from a plain button or from a menu row. */
function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Remove
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button">Merge into…</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => setOpen(true)}>Beta</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Sure?"
        description="It cannot be undone."
        confirmLabel="Yes"
        cancelLabel="Cancel"
        onConfirm={() => {}}
      />
    </>
  );
}

describe('ConfirmDialog without a trigger', () => {
  it.each([
    ['Cancel', () => userEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('hands focus back to the button that opened it on %s', async (_name, dismiss) => {
    render(<Page />);
    screen.getByRole('button', { name: 'Remove' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('dialog');

    await dismiss();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove' })).toHaveFocus());
  });

  it("hands focus back to a menu's button when one of its rows opened it", async () => {
    render(<Page />);
    screen.getByRole('button', { name: 'Merge into…' }).focus();
    await userEvent.keyboard('{Enter}');
    screen.getByRole('menuitem', { name: 'Beta' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('dialog');

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Merge into…' })).toHaveFocus());
  });
});
