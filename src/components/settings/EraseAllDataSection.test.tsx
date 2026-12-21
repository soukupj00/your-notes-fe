import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountStatus } from '@/context/AccountProvider.tsx';
import type { SaveTarget } from '@/lib/backup.ts';
import { newNote } from '@/lib/rows.ts';
import { clearStore, renderWithStore as render, testStore } from '@/test/store.tsx';
import { EraseAllDataSection } from './EraseAllDataSection.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

const account = vi.hoisted(() => ({ status: 'unavailable' as AccountStatus }));
vi.mock('@/context/AccountProvider.tsx', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/context/AccountProvider.tsx')>()),
  useAccount: () => ({ status: account.status }),
}));

// The erase itself reloads the page, which jsdom cannot; e2e/erase-all-data.spec.ts runs it.
const eraseAllData = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/data/useEraseDevice.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/data/useEraseDevice.ts')>()),
  useEraseAllData: () => eraseAllData,
}));

const requestSaveTarget = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backup.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/backup.ts')>()),
  requestSaveTarget,
}));

const target = (confirmed: boolean): SaveTarget => ({ confirmed, write: async () => {} });

const deleteButton = () => screen.findByRole('button', { name: 'settings.erase.label' });
const confirm = async () =>
  userEvent.click(await screen.findByRole('button', { name: 'settings.erase.confirm.confirm' }));

beforeEach(() => {
  vi.clearAllMocks();
  account.status = 'unavailable';
});
afterEach(clearStore);

it.each<[AccountStatus, 'erase' | 'sign out' | 'nothing']>([
  ['unavailable', 'erase'],
  ['signed-out', 'erase'],
  ['signed-in', 'sign out'],
  ['checking', 'nothing'],
])('%s: offers %s', async (status, offered) => {
  account.status = status;
  const { container } = render(<EraseAllDataSection holdsAccountNotes={false} />);

  if (offered === 'erase') expect(await deleteButton()).toBeInTheDocument();
  if (offered === 'sign out') {
    const link = screen.getByRole('link', { name: 'settings.erase.signOutFirst' });
    expect(link).toHaveAttribute('href', '/settings/account');
  }
  if (offered === 'nothing') expect(container).toBeEmptyDOMElement();
});

it("warns that an Account's Notes still here go too", async () => {
  render(<EraseAllDataSection holdsAccountNotes />);

  await userEvent.click(await deleteButton());

  expect(await screen.findByRole('dialog')).toHaveAccessibleDescription(
    'settings.erase.confirm.description settings.erase.confirm.accountNotes'
  );
});

describe('the Backup before the erase', () => {
  beforeEach(() => testStore.notes.add(newNote({})));

  it('erases in the same act once the file is saved', async () => {
    requestSaveTarget.mockResolvedValue(target(true));
    render(<EraseAllDataSection holdsAccountNotes={false} />);

    await userEvent.click(await deleteButton());
    await confirm();

    await waitFor(() => expect(eraseAllData).toHaveBeenCalledTimes(1));
  });

  it('backs out when the save is cancelled', async () => {
    requestSaveTarget.mockResolvedValue(null);
    render(<EraseAllDataSection holdsAccountNotes={false} />);

    await userEvent.click(await deleteButton());
    await confirm();

    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('settings.erase.cancelled'));
    expect(eraseAllData).not.toHaveBeenCalled();
  });

  it('asks to check a download that cannot say it landed, then erases on the second confirm', async () => {
    requestSaveTarget.mockResolvedValue(target(false));
    render(<EraseAllDataSection holdsAccountNotes={false} />);

    await userEvent.click(await deleteButton());
    await confirm();

    expect(await screen.findByText('settings.erase.confirm.checkFile')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(eraseAllData).not.toHaveBeenCalled();

    await confirm();
    await waitFor(() => expect(eraseAllData).toHaveBeenCalledTimes(1));
    expect(requestSaveTarget).toHaveBeenCalledTimes(1);
  });
});

it('erases an empty Device without offering to save the nothing it holds', async () => {
  render(<EraseAllDataSection holdsAccountNotes={false} />);

  await userEvent.click(await deleteButton());
  await screen.findByRole('dialog');
  expect(screen.queryByRole('checkbox')).toBeNull();
  await confirm();

  await waitFor(() => expect(eraseAllData).toHaveBeenCalledTimes(1));
  expect(requestSaveTarget).not.toHaveBeenCalled();
});
