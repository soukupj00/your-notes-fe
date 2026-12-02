import { Editor } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import { BulletList, ListItem } from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TextPrompt } from '../TextPrompt/textPrompt';
import { createMathematics, type MathematicsExtensionOptions } from './Mathematics';

const t = (key: string) => key;

function createEditor(content = '<p>formula </p>') {
  let editor: Editor | null = null;
  editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      BulletList,
      ListItem,
      createMathematics(() => editor, t),
      TextPrompt,
    ],
    content,
  });
  return editor;
}

function formulas(editor: Editor) {
  const found: { latex: string; pos: number }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'inlineMath' || node.type.name === 'blockMath') {
      found.push({ latex: node.attrs.latex, pos });
    }
  });
  return found;
}

function pressEnter(editor: Editor) {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  Object.defineProperty(event, 'keyCode', { value: 13 });
  editor.view.dom.dispatchEvent(event);
}

function getButtonProps(editor: Editor) {
  const ext = editor.extensionManager.extensions.find((e) => e.name === 'Mathematics');
  if (!ext) throw new Error('Mathematics not registered');
  return (ext.options as MathematicsExtensionOptions).button({ editor, t }).componentProps;
}

/** Stands in for `TextPromptHost`: answers every question with `value`. */
function answerPrompts(editor: Editor, value: string | null) {
  const asked = vi.fn();
  editor.storage.textPrompt.registerHost((request, answer) => {
    asked(request);
    answer(value);
  });
  return asked;
}

function hasInlineMath(editor: Editor, latex?: string): boolean {
  let found = false;
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'inlineMath' && (latex === undefined || node.attrs.latex === latex)) {
      found = true;
    }
  });
  return found;
}

describe('Mathematics extension', () => {
  let editor: Editor;

  beforeEach(() => {
    editor = createEditor();
  });

  afterEach(() => {
    editor.destroy();
    vi.restoreAllMocks();
  });

  it('registers inline and block math nodes', () => {
    const names = editor.extensionManager.extensions.map((e) => e.name);
    expect(names).toContain('inlineMath');
    expect(names).toContain('blockMath');
  });

  it('inserts an inlineMath node with the given latex via command', () => {
    editor.commands.insertInlineMath({ latex: 'a+b' });
    expect(hasInlineMath(editor, 'a+b')).toBe(true);
  });

  it('button exposes correct Pattern A props', () => {
    const props = getButtonProps(editor);
    expect(props.icon).toBe('Latex');
    expect(props.tooltip).toBe('editor.math.tooltip');
    // It inserts or edits a formula and never turns maths off, so it reports no pressed state.
    expect(props.toggle).toBeUndefined();
    expect(props.toggleLook).toBe(true);
    expect(typeof props.isActive?.()).toBe('boolean');
  });

  it('button action inserts the LaTeX entered at the prompt', async () => {
    const asked = answerPrompts(editor, '\\frac{a}{b}');
    getButtonProps(editor).action?.();
    await vi.waitFor(() => expect(hasInlineMath(editor, '\\frac{a}{b}')).toBe(true));
    expect(asked).toHaveBeenCalledWith({
      kind: 'math',
      title: 'editor.math.prompt',
      confirmLabel: 'editor.math.insert',
    });
  });

  it.each([
    ['is cancelled', null],
    ['is answered with nothing', '  '],
  ])('button action inserts nothing when the prompt %s', async (_, value) => {
    const asked = answerPrompts(editor, value);
    getButtonProps(editor).action?.();
    await vi.waitFor(() => expect(asked).toHaveBeenCalled());
    await Promise.resolve();
    expect(hasInlineMath(editor)).toBe(false);
  });

  describe.each([
    ['an inline formula', '<p>area <span data-type="inline-math" data-latex="x^2"></span></p>'],
    ['a block formula', '<p>area</p><div data-type="block-math" data-latex="x^2"></div>'],
  ])('with %s selected', (_, content) => {
    beforeEach(() => {
      editor.destroy();
      editor = createEditor(content);
      const [formula] = formulas(editor);
      editor.commands.setNodeSelection(formula?.pos ?? -1);
    });

    it('button action edits that formula instead of inserting one', async () => {
      const asked = answerPrompts(editor, 'y^3');
      getButtonProps(editor).action?.();
      await vi.waitFor(() => expect(formulas(editor).map((f) => f.latex)).toEqual(['y^3']));
      expect(asked).toHaveBeenCalledWith({
        kind: 'math',
        title: 'editor.math.prompt',
        confirmLabel: 'editor.math.apply',
        initial: 'x^2',
      });
    });

    it.each([
      ['an empty', ''],
      ['a blank', '  '],
    ])('applying %s answer deletes that formula and keeps the text', async (_, value) => {
      answerPrompts(editor, value);
      getButtonProps(editor).action?.();
      await vi.waitFor(() => expect(formulas(editor)).toEqual([]));
      expect(editor.getText()).toContain('area');
    });
  });

  const inline = '<span data-type="inline-math" data-latex="x^2"></span>';

  it.each([
    ['in a line', `<p>area ${inline}</p>`],
    ['in a list, whose own Enter would split the line', `<ul><li><p>area ${inline}</p></li></ul>`],
  ])('Enter edits a selected inline formula %s', async (_, content) => {
    editor.destroy();
    editor = createEditor(content);
    editor.commands.setNodeSelection(formulas(editor)[0]?.pos ?? -1);
    const before = editor.getText();
    answerPrompts(editor, 'y^3');

    pressEnter(editor);

    await vi.waitFor(() => expect(formulas(editor).map((f) => f.latex)).toEqual(['y^3']));
    expect(editor.getText()).toBe(before.replace('x^2', 'y^3'));
  });

  // Enter is the keyboard's way past a block, here the last one in the Body.
  it('Enter on a selected block formula adds a line below it and asks nothing', () => {
    editor.destroy();
    editor = createEditor('<p>area</p><div data-type="block-math" data-latex="x^2"></div>');
    editor.commands.setNodeSelection(formulas(editor)[0]?.pos ?? -1);
    const asked = answerPrompts(editor, 'y^3');

    pressEnter(editor);

    expect(asked).not.toHaveBeenCalled();
    expect(editor.state.doc.lastChild?.type.name).toBe('paragraph');
    expect(editor.state.doc.childCount).toBe(3);
  });

  it('Enter in the text breaks the line and asks nothing', () => {
    const asked = answerPrompts(editor, 'y^3');
    editor.commands.focus('end');

    pressEnter(editor);

    expect(asked).not.toHaveBeenCalled();
    expect(editor.state.doc.childCount).toBe(2);
  });
});
