import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actionToast } from './action-toast.ts';

vi.mock('sonner', () => ({ toast: vi.fn() }));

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
});
