import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderRoute } from '@/test/renderRoute.tsx';
import { clearStore, testStore } from '@/test/store.tsx';
import { setViewport } from '@/test/viewport.ts';

// Vitest hoists `vi.mock`, so these cannot come from a shared helper.
vi.mock('react-i18next', async () => {
  const { default: i18n } = await import('@/i18n');
  return { useTranslation: () => ({ t: (key: string) => key, i18n }), default: {} };
});

vi.mock('@/i18n', () => ({
  default: { options: { supportedLngs: ['en'] }, resolvedLanguage: 'en', changeLanguage: vi.fn() },
}));

vi.mock('@/components/notes/NoteEditorDialog.tsx', () => ({
  NoteEditorDialog: () => null,
}));

const MOBILE_WIDTH = 500;

beforeEach(() => {
  setViewport(MOBILE_WIDTH);
});

afterEach(async () => {
  localStorage.clear();
  await clearStore();
});

const back = () => screen.findByRole('button', { name: 'nav.back' });
const appBar = () => document.querySelector('[data-slot="app-bar"]') as HTMLElement;

describe('the topbar left slot', () => {
  it('is the drawer trigger on a Destination', async () => {
    renderRoute('/');

    // The desktop row renders too (it is hidden with CSS, which jsdom does not
    // apply), so scope to the mobile app bar rather than to the document.
    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).getByRole('button', { name: 'nav.toggle' })).toBeInTheDocument();
    expect(within(appBar()).queryByRole('button', { name: 'nav.back' })).not.toBeInTheDocument();
  });

  it('is back on a page that is not a Destination, which gives up the drawer', async () => {
    renderRoute('/settings');

    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).getByRole('button', { name: 'nav.back' })).toBeInTheDocument();
    // Deliberate: Settings is not in `navItems.ts`, so it trades the drawer trigger for a way out.
    expect(within(appBar()).queryByRole('button', { name: 'nav.toggle' })).not.toBeInTheDocument();
  });

  // The regression this file guards: Labels is a Destination in `navItems.ts`, so it gets the
  // trigger, not Back to a parent the user had likely never been on.
  it('is the drawer trigger on the labels Destination', async () => {
    renderRoute('/labels');

    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).getByRole('button', { name: 'nav.toggle' })).toBeInTheDocument();
    expect(within(appBar()).queryByRole('button', { name: 'nav.back' })).not.toBeInTheDocument();
  });
});

describe('BackButton', () => {
  it('returns where you actually came from when there is history', async () => {
    // Deliberately not `/`: the fallback parent is `/`, so a test that arrives
    // from there cannot tell the two branches apart.
    const router = renderRoute(['/archive', '/settings']);

    await userEvent.click(await back());

    await waitFor(() => expect(router.state.location.pathname).toBe('/archive'));
  });

  // The branch manual testing never reaches: a cold entry has nothing to pop,
  // and popping there would leave the app - which on an installed iOS PWA means
  // the user has no way back in except relaunching it.
  it('falls back to the parent on a cold entry', async () => {
    const router = renderRoute('/settings');

    await userEvent.click(await back());

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  // A reload on a subpage, or a PWA restored there: Back goes up to the Settings home, not out.
  it('falls back to the Settings home on a cold entry to a Settings subpage', async () => {
    const router = renderRoute('/settings/toolbar');

    await userEvent.click(await back());

    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
  });

  it('pops history on a Settings subpage rather than going to its parent', async () => {
    const router = renderRoute(['/archive', '/settings/general']);

    await userEvent.click(await back());

    await waitFor(() => expect(router.state.location.pathname).toBe('/archive'));
  });
});

describe('the topbar title', () => {
  it('names the feeds that are otherwise indistinguishable', async () => {
    renderRoute('/archive');

    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).getByText('nav.archive')).toBeInTheDocument();
  });

  // `/` is the default surface and says so by carrying the search box instead.
  it('leaves the default feed untitled', async () => {
    renderRoute('/');

    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).queryByText('nav.notes')).not.toBeInTheDocument();
    expect(within(appBar()).getByRole('searchbox')).toBeInTheDocument();
  });

  it('resolves a tag route to the tag name', async () => {
    const now = new Date().toISOString();
    await testStore.tags.add({
      id: 't1',
      name: 'Work',
      color: 'blue',
      createdAt: now,
      updatedAt: now,
    });

    renderRoute('/tag/t1');

    await waitFor(() => expect(within(appBar()).getByText('Work')).toBeInTheDocument());
  });

  // One row like the Feed's: search, Sort and View stay pinned and the title rides on its edge.
  it('keeps the search box in the bar when there is a title', async () => {
    renderRoute('/archive');

    await waitFor(() => expect(appBar()).not.toBeNull());
    expect(within(appBar()).getByRole('searchbox')).toBeInTheDocument();
    expect(within(appBar()).getByText('nav.archive')).toBeInTheDocument();
    expect(screen.getAllByRole('searchbox')).toHaveLength(2); // desktop row + mobile row
  });

  it.each([
    ['/archive', 'nav.archive', 'svg.lucide-archive'],
    ['/trash', 'nav.trash', 'svg.lucide-trash-2'],
  ])('marks %s with the drawer’s own icon', async (path, title, mark) => {
    renderRoute(path);

    await waitFor(() => expect(appBar()).not.toBeNull());
    const legend = (await within(appBar()).findByText(title)).parentElement;
    expect(legend?.querySelector(mark)).not.toBeNull();
  });

  it('marks a label with its colour dot', async () => {
    const now = new Date().toISOString();
    await testStore.tags.add({
      id: 't1',
      name: 'Work',
      color: 'blue',
      createdAt: now,
      updatedAt: now,
    });

    renderRoute('/tag/t1');

    await waitFor(() => expect(appBar()).not.toBeNull());
    const legend = (await within(appBar()).findByText('Work')).parentElement;
    expect(legend?.querySelector('[data-note-color="blue"]')).not.toBeNull();
  });
});
