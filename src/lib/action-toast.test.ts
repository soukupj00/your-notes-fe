import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actionToast, dismissActionToast } from './action-toast.ts';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { dismiss: vi.fn() }) }));

const undo = { action: { label: 'Undo', onClick: () => undefined } };

function openModal(parent: Element = document.body) {
  const modal = document.createElement('div');
  modal.setAttribute('aria-modal', 'true');
  parent.append(modal);
  return modal;
}

// MutationObserver calls back in a microtask.
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('actionToast', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.mocked(toast).mockClear();
    vi.mocked(toast.dismiss).mockClear();
  });

  it('shows at once when no modal is open', () => {
    actionToast('Archived', undo);
    expect(toast).toHaveBeenCalledWith('Archived', undo);
  });

  it('waits for every open modal to close, then shows once', async () => {
    const note = openModal();
    const sheet = openModal();
    actionToast('Toolbar reset', undo);

    sheet.remove();
    await settle();
    expect(toast).not.toHaveBeenCalled();

    note.remove();
    await settle();
    expect(toast).toHaveBeenCalledOnce();

    openModal().remove();
    await settle();
    expect(toast).toHaveBeenCalledOnce();
  });

  it('shows once a modal stops saying it is modal, still mounted', async () => {
    const modal = openModal();
    actionToast('Undo', undo);
    modal.removeAttribute('aria-modal');
    await settle();
    expect(toast).toHaveBeenCalledOnce();
  });

  it('sees a modal deep in the page, as the Welcome is', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    const welcome = openModal(root);
    actionToast('Update ready', undo);
    welcome.remove();
    await settle();
    expect(toast).toHaveBeenCalledOnce();
  });

  it('dismisses a shown toast by its id', () => {
    actionToast('Arranged', { ...undo, id: 'arrange' });
    dismissActionToast('arrange');
    expect(toast.dismiss).toHaveBeenCalledWith('arrange');
  });

  it('cancels a held toast, which then never shows', async () => {
    const modal = openModal();
    actionToast('Toolbar reset', { ...undo, id: 'reset' });
    dismissActionToast('reset');

    modal.remove();
    await settle();
    expect(toast).not.toHaveBeenCalled();
  });

  it('replaces a held toast with a newer one of the same id', async () => {
    const modal = openModal();
    actionToast('Reset to Minimal', { ...undo, id: 'reset' });
    actionToast('Reset to Everything', { ...undo, id: 'reset' });

    modal.remove();
    await settle();
    expect(toast).toHaveBeenCalledOnce();
    expect(toast).toHaveBeenCalledWith('Reset to Everything', { ...undo, id: 'reset' });
  });
});
