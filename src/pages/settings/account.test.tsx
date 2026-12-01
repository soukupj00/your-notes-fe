import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountProvider } from '@/context/AccountProvider.tsx';
import type { AccountService, Session } from '@/data/Remote.ts';
import { clearStore, testStore, withStore } from '@/test/store.tsx';
import AccountSettingsPage from './account.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) =>
      options ? `${key} ${Object.values(options).join(' ')}` : key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  Navigate: ({ to }: { to: string }) => <p>redirected to {to}</p>,
}));

afterEach(clearStore);

const SESSION: Session = {
  accountId: 'a1',
  username: 'ada',
  role: 'owner',
  deviceId: 'd1',
  deviceName: 'Laptop',
};

function signedIn(): AccountService {
  return {
    session: async () => SESSION,
    signOut: vi.fn(async () => {}),
    devices: async () => [
      { id: 'd1', name: 'Laptop', lastSeenAt: '2026-01-01T00:00:00.000Z', current: true },
    ],
    shares: async () => [],
    accounts: async () => [
      { id: 'a1', username: 'ada', role: 'owner', createdAt: '2026-01-01T00:00:00.000Z' },
    ],
  } as Partial<AccountService> as AccountService;
}

function mount(service: AccountService | null) {
  return render(
    withStore(
      <AccountProvider service={service}>
        <AccountSettingsPage />
      </AccountProvider>
    )
  );
}

describe('the Account page', () => {
  it.each([
    ['no server answers', null],
    [
      'nobody is signed in',
      {
        session: async () => null,
        setupNeeded: async () => false,
      } as Partial<AccountService> as AccountService,
    ],
  ])('sends the user back to Settings when %s', async (_name, service) => {
    mount(service);

    expect(await screen.findByText('redirected to /settings')).toBeInTheDocument();
  });

  it('waits for the session check instead of redirecting', async () => {
    mount({ session: () => new Promise(() => {}) } as Partial<AccountService> as AccountService);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText(/redirected/)).toBeNull();
  });

  it('shows the account card, Devices, Shared notes and Members, in that order', async () => {
    mount(signedIn());

    expect(await screen.findByText('ada')).toBeInTheDocument();
    expect(screen.getByText('account.section.owner')).toBeInTheDocument();
    await screen.findByText('account.members.title');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'account.devices.title',
      'share.section.title',
      'account.members.title',
    ]);
    expect(screen.getByText('share.section.none')).toBeInTheDocument();
  });

  it("names each row's button after its row, so no two read the same", async () => {
    const T0 = '2026-01-01T00:00:00.000Z';
    for (const [id, header] of [
      ['n1', 'Groceries'],
      ['n2', 'Trip plan'],
    ]) {
      await testStore.notes.add({ id, header, state: 'active', createdAt: T0, updatedAt: T0 });
    }
    const service = signedIn();
    mount({
      ...service,
      devices: async () => [
        ...(await service.devices()),
        { id: 'd2', name: 'Phone', lastSeenAt: T0, current: false },
        { id: 'd3', name: 'Tablet', lastSeenAt: T0, current: false },
      ],
      shares: async () => [
        { id: 's1', noteId: 'n1', token: 't1', createdAt: T0 },
        { id: 's2', noteId: 'n2', token: 't2', createdAt: T0 },
      ],
      accounts: async () => [
        ...(await service.accounts()),
        { id: 'a2', username: 'bob', role: 'member', createdAt: T0 },
        { id: 'a3', username: 'cy', role: 'member', createdAt: T0 },
      ],
    } as AccountService);

    for (const row of ['Tablet', 'Trip plan', 'cy']) await screen.findByText(row);
    for (const name of [
      'account.devices.removeNamed Phone',
      'account.devices.removeNamed Tablet',
      'share.stopNamed Groceries',
      'share.stopNamed Trip plan',
      'account.members.resetNamed bob',
      'account.members.resetNamed cy',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  // Each was a row whose button repeated its label; on a phone the button dropped under it.
  it.each(['account.devices.add', 'account.members.invite'])(
    'offers %s as a row of its own, not a row with a button',
    async (label) => {
      mount(signedIn());

      expect(await screen.findByRole('button', { name: label })).toBeInTheDocument();
      expect(screen.getAllByText(label)).toHaveLength(1);
    }
  );

  it('sends the user back to Settings once they sign out here', async () => {
    mount(signedIn());

    await userEvent.click(await screen.findByRole('button', { name: 'account.section.signOut' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'account.section.eraseConfirm',
      })
    );

    await waitFor(() => expect(screen.getByText('redirected to /settings')).toBeInTheDocument());
  });
});

describe('focus after a row leaves', () => {
  const T0 = '2026-01-01T00:00:00.000Z';

  /** A server holding `devices` besides this one and a Share Link per name in `shares`. */
  async function serverWith({
    devices = [],
    shares = [],
    revokeDevice,
  }: {
    devices?: string[];
    shares?: string[];
    revokeDevice?: (id: string, remove: () => void) => Promise<void>;
  }) {
    let others = devices.map((name) => ({ id: name, name, lastSeenAt: T0, current: false }));
    let open = shares.map((name) => ({ id: name, noteId: name, token: name, createdAt: T0 }));
    for (const name of shares) {
      await testStore.notes.add({
        id: name,
        header: name,
        state: 'active',
        createdAt: T0,
        updatedAt: T0,
      });
    }
    const service = signedIn();
    const drop = (id: string) => () => {
      others = others.filter((d) => d.id !== id);
    };
    return {
      ...service,
      devices: async () => [...(await service.devices()), ...others],
      revokeDevice: (id: string) => (revokeDevice ?? (async (_, remove) => remove()))(id, drop(id)),
      shares: async () => open,
      revokeShare: async (id: string) => {
        open = open.filter((s) => s.id !== id);
      },
    } as AccountService;
  }

  async function pressByKeyboard(name: string) {
    (await screen.findByRole('button', { name })).focus();
    await userEvent.keyboard('{Enter}');
  }

  async function removeByKeyboard(device: string) {
    await pressByKeyboard(`account.devices.removeNamed ${device}`);
    const dialog = await screen.findByRole('dialog');
    within(dialog).getByRole('button', { name: 'account.devices.remove' }).focus();
    await userEvent.keyboard('{Enter}');
  }

  it.each([
    {
      act: 'removing a middle Device',
      devices: ['Phone', 'Tablet', 'Watch'],
      leave: 'Tablet',
      lands: 'account.devices.removeNamed Watch',
    },
    {
      act: 'removing the last Device',
      devices: ['Phone', 'Tablet'],
      leave: 'Tablet',
      lands: 'account.devices.removeNamed Phone',
    },
    {
      act: 'removing the only other Device',
      devices: ['Phone'],
      leave: 'Phone',
      lands: 'account.devices.add',
    },
  ])('$act hands focus to $lands', async ({ devices, leave, lands }) => {
    mount(await serverWith({ devices }));

    await removeByKeyboard(leave);

    await waitFor(() => expect(document.activeElement).toHaveAccessibleName(lands));
  });

  it('finds the neighbour by place when another Device had already removed this one', async () => {
    mount(
      await serverWith({
        devices: ['Phone', 'Tablet', 'Watch'],
        revokeDevice: async (_, remove) => {
          remove();
          throw new Error('404');
        },
      })
    );

    await removeByKeyboard('Tablet');

    await waitFor(() =>
      expect(document.activeElement).toHaveAccessibleName('account.devices.removeNamed Watch')
    );
  });

  it.each([
    {
      act: 'stopping a middle Share Link',
      shares: ['Alpha', 'Beta', 'Gamma'],
      leave: 'Beta',
      lands: 'share.stopNamed Gamma',
    },
    {
      act: 'stopping the last Share Link',
      shares: ['Alpha', 'Beta'],
      leave: 'Beta',
      lands: 'share.stopNamed Alpha',
    },
  ])('$act hands focus to $lands', async ({ shares, leave, lands }) => {
    mount(await serverWith({ shares }));

    await pressByKeyboard(`share.stopNamed ${leave}`);

    await waitFor(() => expect(document.activeElement).toHaveAccessibleName(lands));
  });

  it('stopping the only Share Link hands focus to the line that says none is left', async () => {
    mount(await serverWith({ shares: ['Alpha'] }));

    await pressByKeyboard('share.stopNamed Alpha');

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByText('share.section.none'))
    );
  });

  it.each([
    ['Cancel', () => userEvent.click(screen.getByRole('button', { name: 'account.cancel' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('%s on the Remove dialog hands focus back to its Remove', async (_name, dismiss) => {
    mount(await serverWith({ devices: ['Phone', 'Tablet'] }));

    await pressByKeyboard('account.devices.removeNamed Tablet');
    await screen.findByRole('dialog');
    await dismiss();

    await waitFor(() =>
      expect(document.activeElement).toHaveAccessibleName('account.devices.removeNamed Tablet')
    );
  });

  it('leaves focus alone when the user has moved it before the row goes', async () => {
    let finish = () => {};
    mount(
      await serverWith({
        devices: ['Phone', 'Tablet'],
        revokeDevice: (_, remove) =>
          new Promise((done) => {
            finish = () => {
              remove();
              done();
            };
          }),
      })
    );

    await removeByKeyboard('Tablet');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const signOut = screen.getByRole('button', { name: 'account.section.signOut' });
    signOut.focus();
    finish();

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'account.devices.removeNamed Tablet' })
      ).toBeNull()
    );
    expect(document.activeElement).toBe(signOut);
  });
});
