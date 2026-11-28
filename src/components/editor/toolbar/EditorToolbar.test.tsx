import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Editor } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bold, BulletList, Italic, OrderedList } from '@/components/editor/extensions/formatting';
import { ListItem } from '@/components/editor/extensions/ListItem/ListItem';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PreferencesProvider } from '@/context/PreferencesProvider.tsx';
import { setViewport } from '@/test/viewport.ts';
import { EditorToolbar } from './EditorToolbar';
import type { ToolbarLayout } from './types';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const editors: Editor[] = [];
afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function createEditor() {
  const editor = new Editor({
    extensions: [Document, Paragraph, Text, Bold, Italic, BulletList, OrderedList, ListItem],
    content: '<p>hi</p>',
  });
  editors.push(editor);
  return editor;
}

/**
 * Makes the row wider than its box: jsdom measures 0, so `useEdgeFade` never sees an
 * overflow. Call the returned restore, as this repo does not set `restoreMocks`.
 */
function stubOverflow({ scrollWidth, clientWidth }: { scrollWidth: number; clientWidth: number }) {
  const spies = [
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth),
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth),
  ];
  return () => {
    for (const spy of spies) spy.mockRestore();
  };
}

function renderToolbar(layout?: ToolbarLayout) {
  const editor = createEditor();
  render(
    // The `⚙` opens the Layout editor, which reads the preferences store.
    <PreferencesProvider>
      <TooltipProvider>
        <EditorToolbar editor={editor} layouts={{ compact: layout, wide: layout }} />
      </TooltipProvider>
    </PreferencesProvider>
  );
}

/** The buttons the bar drew, in DOM order, by accessible name. */
function renderedNames(): string[] {
  return Array.from(screen.getByTestId('editor-toolbar').querySelectorAll('button')).map(
    (button) => button.getAttribute('aria-label') ?? button.textContent ?? ''
  );
}

const LAYOUT: ToolbarLayout = [
  {
    id: 'list',
    on: true,
    collapsed: false,
    members: [
      { id: 'ordered-list', on: true },
      { id: 'bullet-list', on: true },
      { id: 'task-list', on: false },
    ],
  },
  {
    id: 'format',
    on: true,
    collapsed: false,
    members: [
      { id: 'italic', on: true },
      { id: 'bold', on: true },
      { id: 'strike', on: false },
      { id: 'underline', on: false },
      { id: 'code', on: false },
      { id: 'link', on: false },
      { id: 'clear', on: false },
    ],
  },
];

describe('EditorToolbar', () => {
  beforeEach(() => setViewport(1024));

  it('renders the resolved items in the stored order', () => {
    renderToolbar(LAYOUT);
    expect(renderedNames()).toEqual([
      'editor.orderedList.tooltip',
      'editor.bulletList.tooltip',
      'editor.italic.tooltip',
      'editor.bold.tooltip',
      // Reconciliation appends the families this stored Layout predates, and
      // `meta` is on by default - "absent means new, not hidden".
      'editor.toolbar.customize',
    ]);
  });

  it('skips an item whose extension is not mounted, rather than blanking the bar', () => {
    // This editor has no Mathematics or media extensions, so `block` and
    // `media` cannot resolve - the rest of the bar must still draw.
    renderToolbar([
      ...LAYOUT,
      {
        id: 'block',
        on: true,
        collapsed: false,
        members: [
          { id: 'math', on: true },
          { id: 'blockquote', on: false },
          { id: 'code-block', on: false },
          { id: 'divider', on: false },
        ],
      },
    ]);
    expect(renderedNames()).toContain('editor.bold.tooltip');
    expect(renderedNames()).not.toContain('editor.math.tooltip');
  });

  it('draws a collapsed family as one trigger instead of its leaves', () => {
    renderToolbar([{ ...LAYOUT[0], collapsed: true }, LAYOUT[1]]);
    // The two list leaves become one trigger; format stays expanded.
    expect(renderedNames()).toEqual([
      'editor.toolbar.family.list',
      'editor.italic.tooltip',
      'editor.bold.tooltip',
      'editor.toolbar.customize',
    ]);
  });

  it('pins the first family on a compact bar that scrolls, and only there', () => {
    const restore = stubOverflow({ scrollWidth: 500, clientWidth: 312 });
    try {
      setViewport(360);
      renderToolbar(LAYOUT);
      const pinned = screen.getByTestId('editor-toolbar').querySelectorAll('[data-pinned]');
      // Exactly one, and it is the first family in the user's order.
      expect(pinned).toHaveLength(1);
      expect(pinned[0].querySelector('button')?.getAttribute('aria-label')).toBe(
        'editor.orderedList.tooltip'
      );

      cleanup();
      setViewport(1024);
      renderToolbar(LAYOUT);
      // A wide bar wraps rather than scrolls, so nothing can scroll away from it.
      expect(screen.getByTestId('editor-toolbar').querySelectorAll('[data-pinned]')).toHaveLength(
        0
      );
    } finally {
      restore();
    }
  });

  it('leaves a bar that fits unpinned, so its buttons can be spaced evenly', () => {
    const restore = stubOverflow({ scrollWidth: 292, clientWidth: 312 });
    try {
      setViewport(360);
      renderToolbar(LAYOUT);
      // Nothing can scroll under a pin on a bar with nothing to scroll, and the
      // wrapper would cost the even spacing: it makes its family one flex item,
      // which `justify-between` spreads around instead of within.
      expect(screen.getByTestId('editor-toolbar').querySelectorAll('[data-pinned]')).toHaveLength(
        0
      );
    } finally {
      restore();
    }
  });

  it('wraps the pinned family without costing the row any width', () => {
    const restore = stubOverflow({ scrollWidth: 500, clientWidth: 312 });
    try {
      setViewport(360);
      renderToolbar(LAYOUT);
      const bar = screen.getByTestId('editor-toolbar');
      const pin = bar.querySelector('[data-pinned]');
      // Padding here would latch the pin on: a bar that fit unpinned would overflow
      // because it pinned. The wrapper must measure exactly what its buttons measure.
      expect(pin?.className).toContain('gap-0.5');
      expect(pin?.className).not.toMatch(/(^|\s)-?p[xlrtby]?-/);
    } finally {
      restore();
    }
  });

  it('fades the start after the pinned family, never over it, once the row has scrolled', () => {
    const restore = stubOverflow({ scrollWidth: 500, clientWidth: 312 });
    try {
      setViewport(360);
      renderToolbar(LAYOUT);
      const bar = screen.getByTestId('editor-toolbar');
      expect(bar.querySelector('[data-edge-fade]')).toBeNull();

      bar.scrollLeft = 80;
      fireEvent.scroll(bar);
      expect(bar.dataset.overflowStart).toBeUndefined();
      expect(bar.querySelector('[data-pinned] > [data-edge-fade]')).not.toBeNull();
    } finally {
      restore();
    }
  });

  it('wraps on a wide window and scrolls on a compact one, never wrapping there', () => {
    setViewport(1024);
    renderToolbar(LAYOUT);
    const wide = screen.getByTestId('editor-toolbar');
    expect(wide.dataset.widthClass).toBe('wide');
    expect(wide.className).toContain('flex-wrap');

    cleanup();
    setViewport(360);
    renderToolbar(LAYOUT);
    const compact = screen.getByTestId('editor-toolbar');
    expect(compact.dataset.widthClass).toBe('compact');
    // Stealing vertical space from the note above the keyboard is the one thing
    // this bar may not do, so it scrolls instead of wrapping.
    expect(compact.className).not.toContain('flex-wrap');
    expect(compact.className).toContain('overflow-x-auto');
    // Packed from the left at the gap `.touch-slot` splits, so undo lines up with the
    // content above it (DESIGN.md, Touch Rule).
    expect(compact.className).toContain('gap-0.5');
    expect(compact.className).not.toContain('justify-between');
  });
});

/** Just the gear, which is the whole `meta` family. */
const META_ONLY: ToolbarLayout = [
  { id: 'meta', on: true, collapsed: false, members: [{ id: 'customize', on: true }] },
];

describe('the customize gear', () => {
  beforeEach(() => setViewport(1024));

  it('renders even though no extension backs it', () => {
    renderToolbar(META_ONLY);

    // Every other Item is dropped when its extension is unmounted; this one has
    // no extension at all, and dropping it would leave no way into the sheet.
    expect(screen.getByTestId('toolbar-customize')).toBeInTheDocument();
  });

  it('opens the Layout editor in a sheet, without navigating away', async () => {
    const user = userEvent.setup();
    renderToolbar(META_ONLY);

    await user.click(screen.getByTestId('toolbar-customize'));

    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('settings.toolbar.title')).toBeInTheDocument();
    // The bar it is editing is still mounted behind it: nothing was routed to,
    // so an unsaved draft in the editor is untouched.
    expect(screen.getByTestId('editor-toolbar')).toBeInTheDocument();
  });

  // A plain button gave no sign that it opens a dialog, and focus fell to `body` on close.
  it('opens its sheet as a dialog trigger and takes focus back when it closes', async () => {
    const user = userEvent.setup();
    renderToolbar(META_ONLY);
    const trigger = screen.getByTestId('toolbar-customize');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    await screen.findByRole('dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).not.toHaveAttribute('aria-pressed');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('leaves Settings as the only way in once it is switched off', () => {
    renderToolbar([
      { id: 'meta', on: true, collapsed: false, members: [{ id: 'customize', on: false }] },
    ]);

    expect(screen.queryByTestId('toolbar-customize')).not.toBeInTheDocument();
  });
});
