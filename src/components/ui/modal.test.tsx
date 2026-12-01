import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, DialogContent, DialogTitle } from './dialog.tsx';
import { Sheet, SheetContent, SheetTitle } from './sheet.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe.each([
  {
    name: 'Dialog',
    open: () => (
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Open</DialogTitle>
        </DialogContent>
      </Dialog>
    ),
  },
  {
    name: 'Sheet',
    open: () => (
      <Sheet open>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>Open</SheetTitle>
        </SheetContent>
      </Sheet>
    ),
  },
])('$name', ({ open }) => {
  it('says it is modal, so what waits for a modal can see it', () => {
    render(open());
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });
});
