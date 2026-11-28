import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AccountForm } from './AccountForm.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function mount(credentials: 'current' | 'new') {
  render(
    <AccountForm credentials={credentials} via="password" submitLabel="Go" onSubmit={vi.fn()} />
  );
}

describe('AccountForm', () => {
  it.each(['current', 'new'] as const)(
    'a %s password can be shown and hidden again',
    async (credentials) => {
      mount(credentials);
      const password = screen.getByLabelText('account.password');
      const reveal = screen.getByRole('button', { name: 'account.showPassword' });

      expect(reveal).toHaveAttribute('type', 'button');
      expect(password).toHaveAttribute('type', 'password');
      expect(reveal).toHaveAttribute('aria-pressed', 'false');

      await userEvent.type(password, 'secret one');
      await userEvent.click(reveal);
      expect(password).toHaveAttribute('type', 'text');
      expect(password).toHaveValue('secret one');
      expect(reveal).toHaveAttribute('aria-pressed', 'true');

      await userEvent.click(reveal);
      expect(password).toHaveAttribute('type', 'password');
      expect(reveal).toHaveAttribute('aria-pressed', 'false');
    }
  );

  it('says the no-spaces rule only when an account is created', () => {
    mount('current');
    expect(screen.getByLabelText('account.username')).not.toHaveAccessibleDescription();
  });
});
