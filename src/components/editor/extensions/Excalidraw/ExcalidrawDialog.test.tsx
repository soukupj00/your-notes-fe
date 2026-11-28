import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '@/test/renderInRouter.tsx';
import type { ExcalidrawScene } from './scene';

// Shared mutable scene state the mocked canvas reads/writes, so a "draw" click is
// visible both to onChange (dirty flag) and to the excalidrawAPI ref (Save read).
const mockState = vi.hoisted(() => ({ elements: [] as unknown[] }));

// Mock the heavy canvas: expose an excalidrawAPI and a "draw" button that adds an
// element and fires onChange. `mockState.elements` backs getSceneElements.
vi.mock('@excalidraw/excalidraw', () => ({
  Excalidraw: ({
    excalidrawAPI,
    onChange,
    langCode,
  }: {
    excalidrawAPI?: (api: unknown) => void;
    onChange?: (els: unknown[], app: unknown, files: unknown) => void;
    langCode?: string;
  }) => {
    excalidrawAPI?.({
      getSceneElements: () => mockState.elements,
      getAppState: () => ({ viewBackgroundColor: '#fff' }),
      getFiles: () => ({}),
    });
    return (
      <>
        <output data-testid="canvas-language">{langCode ?? 'unset'}</output>
        <button
          type="button"
          data-testid="draw"
          onClick={() => {
            mockState.elements = [{ id: 'e1' }];
            onChange?.(mockState.elements, {}, {});
          }}
        >
          canvas
        </button>
        <button
          type="button"
          data-testid="erase"
          onClick={() => {
            mockState.elements = [];
            onChange?.([{ id: 'e1', isDeleted: true }], {}, {});
          }}
        >
          erase
        </button>
        <button
          type="button"
          data-testid="unchanged"
          onClick={() =>
            onChange?.(
              mockState.elements,
              {
                viewBackgroundColor: '#ffffff',
                width: 1200,
                height: 800,
                zoom: { value: 1 },
                selectedElementIds: {},
              },
              {}
            )
          }
        >
          unchanged canvas callback
        </button>
      </>
    );
  },
  serializeAsJSON: (elements: readonly unknown[], appState: unknown, files: unknown) =>
    JSON.stringify({ elements, appState, files }),
}));

import { ExcalidrawDialog } from './ExcalidrawDialog';

const t = (k: string) => k;

async function setup(overrides: Partial<Parameters<typeof ExcalidrawDialog>[0]> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  const onDelete = vi.fn();
  const props = {
    open: true,
    mode: 'new' as const,
    initialScene: { elements: [], appState: {}, files: {} } as ExcalidrawScene,
    onSave,
    onClose,
    onDelete,
    t,
    locale: 'en',
    ...overrides,
  };
  const { router } = await renderInRouter(<ExcalidrawDialog {...props} />);
  return { onSave, onClose, onDelete, router };
}

beforeEach(() => {
  mockState.elements = [];
});

describe('ExcalidrawDialog', () => {
  it('is named Drawing and described by nothing, so the title is read once', async () => {
    await setup();

    const dialog = screen.getByRole('dialog', { name: 'editor.excalidraw.title' });
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it.each([
    ['en', 'en'],
    ['cs', 'cs-CZ'],
  ])('draws the canvas in the app language %s as %s', async (locale, langCode) => {
    await setup({ locale });
    expect(screen.getByTestId('canvas-language')).toHaveTextContent(langCode);
  });

  it('disables Save when the scene is empty and shows the shared Save icon', async () => {
    await setup();
    const save = screen.getByRole('button', { name: 'editor.excalidraw.save' });
    expect(save).toBeDisabled();
    expect(save.querySelector('.lucide-save')).toBeTruthy();
  });

  it('enables Save after a draw and emits the scene to onSave', async () => {
    const { onSave } = await setup();
    await userEvent.click(screen.getByTestId('draw'));
    const save = screen.getByRole('button', { name: 'editor.excalidraw.save' });
    expect(save).toBeEnabled();
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ elements: [{ id: 'e1' }] }));
  });

  // Excalidraw's onChange keeps erased elements, flagged `isDeleted`.
  it('disables Save again once everything drawn is erased', async () => {
    await setup();
    await userEvent.click(screen.getByTestId('draw'));
    await userEvent.click(screen.getByTestId('erase'));
    expect(screen.getByRole('button', { name: 'editor.excalidraw.save' })).toBeDisabled();
  });

  it('shows the discard-confirm when cancelling a dirty scene; confirm closes, keep-editing does not', async () => {
    const { onClose } = await setup();
    await userEvent.click(screen.getByTestId('draw')); // make dirty
    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.cancel' }));
    expect(await screen.findByText('editor.excalidraw.discardTitle')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.discardCancel' }));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.discardConfirm' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // A push stands in for Back: the memory history runs blockers on push and replace only.
  // The real Back is e2e/drawing.spec.ts.
  it('holds a navigation away from a dirty scene behind the discard-confirm', async () => {
    const { router, onClose } = await setup();
    await userEvent.click(screen.getByTestId('draw'));

    router.history.push('/away');
    await userEvent.click(
      await screen.findByRole('button', { name: 'editor.excalidraw.discardCancel' })
    );
    await waitFor(() =>
      expect(screen.queryByText('editor.excalidraw.discardTitle')).not.toBeInTheDocument()
    );
    expect(router.history.location.pathname).toBe('/');

    router.history.push('/away');
    await userEvent.click(
      await screen.findByRole('button', { name: 'editor.excalidraw.discardConfirm' })
    );
    await waitFor(() => expect(router.history.location.pathname).toBe('/away'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('while a Save commits, refuses a second Save and a navigation, without asking', async () => {
    let finish = () => {};
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { router } = await setup({ onSave });
    await userEvent.click(screen.getByTestId('draw'));
    const save = screen.getByRole('button', { name: 'editor.excalidraw.save' });
    await userEvent.click(save);
    expect(save).toBeDisabled();

    router.history.push('/away');
    await waitFor(() => expect(router.history.location.pathname).toBe('/'));
    expect(screen.queryByText('editor.excalidraw.discardTitle')).not.toBeInTheDocument();

    finish();
    await waitFor(() => expect(save).toBeEnabled());
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('closes silently once everything drawn is erased again', async () => {
    const { onClose } = await setup();
    await userEvent.click(screen.getByTestId('draw'));
    await userEvent.click(screen.getByTestId('erase'));
    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets a navigation away from an untouched scene through', async () => {
    const { router } = await setup();
    router.history.push('/away');
    await waitFor(() => expect(router.history.location.pathname).toBe('/away'));
    expect(screen.queryByText('editor.excalidraw.discardTitle')).not.toBeInTheDocument();
  });

  it('closes silently (no discard-confirm) when Excalidraw reports an unchanged scene', async () => {
    const { onClose } = await setup();
    await userEvent.click(screen.getByTestId('unchanged'));
    await userEvent.click(screen.getByRole('button', { name: 'editor.excalidraw.cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('editor.excalidraw.discardTitle')).not.toBeInTheDocument();
  });

  it('renders Delete in edit mode (calls onDelete) and none in new mode', async () => {
    const { onDelete } = await setup({
      mode: 'edit',
      initialScene: { elements: [{ id: 'x' }], appState: {}, files: {} },
    });
    const deleteButtons = screen.getAllByRole('button', {
      name: 'editor.excalidraw.deleteAction',
    });
    expect(deleteButtons[0].querySelector('.lucide-trash-2')).toBeTruthy();
    await userEvent.click(deleteButtons[0]);
    expect(await screen.findByText('editor.excalidraw.deleteModal')).toBeInTheDocument();
    await userEvent.click(
      screen
        .getAllByRole('button', { name: 'editor.excalidraw.deleteAction' })
        .at(-1) as HTMLElement
    );
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('does not render Delete in new mode', async () => {
    await setup({ mode: 'new' });
    expect(
      screen.queryByRole('button', { name: 'editor.excalidraw.deleteAction' })
    ).not.toBeInTheDocument();
  });

  it('does not close on Escape (no accidental dismiss)', async () => {
    const { onClose } = await setup();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(onClose).not.toHaveBeenCalled());
  });
});
