import type { Editor } from '@tiptap/core';
import { Mathematics as TiptapMathematics } from '@tiptap/extension-mathematics';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import { ActionButton } from '@/components/ui/ActionButton.tsx';
import type { ButtonContext, ButtonView, TFunction } from '../button-types';
import { askText } from '../TextPrompt/textPrompt';

export interface MathematicsExtensionOptions {
  button: (context: ButtonContext) => ButtonView;
}

export async function insertMath(editor: Editor, t: TFunction) {
  const latex = await askText(editor, {
    kind: 'math',
    title: t('editor.math.prompt'),
    confirmLabel: t('editor.math.insert'),
  });
  if (latex?.trim()) editor.chain().focus().insertInlineMath({ latex }).run();
}

type MathKind = 'inlineMath' | 'blockMath';

const isMathKind = (name: string): name is MathKind =>
  name === 'inlineMath' || name === 'blockMath';

async function editMath(
  editor: Editor,
  kind: MathKind,
  node: ProseMirrorNode,
  pos: number,
  t: TFunction
) {
  const latex = await askText(editor, {
    kind: 'math',
    title: t('editor.math.prompt'),
    confirmLabel: t('editor.math.apply'),
    initial: node.attrs.latex ?? '',
  });
  if (latex === null) {
    return;
  }
  // Pass `pos` explicitly: without it the command reads the original cursor
  // selection (not the clicked node) and would no-op inside a chain.
  if (!latex.trim()) {
    const remove = kind === 'inlineMath' ? 'deleteInlineMath' : 'deleteBlockMath';
    editor.chain()[remove]({ pos }).focus().run();
    return;
  }
  const update = kind === 'inlineMath' ? 'updateInlineMath' : 'updateBlockMath';
  editor.chain()[update]({ latex, pos }).focus().run();
}

function selectedFormula(editor: Editor) {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection)) return null;
  const kind = selection.node.type.name;
  if (!isMathKind(kind)) return null;
  return { kind, node: selection.node, pos: selection.from };
}

const isPlainEnter = (event: KeyboardEvent) =>
  event.key === 'Enter' && !(event.shiftKey || event.ctrlKey || event.metaKey || event.altKey);

/** Edits the selected formula, else inserts one, so a formula is editable without a pointer. */
export function openMath(editor: Editor, t: TFunction) {
  const formula = selectedFormula(editor);
  if (!formula) return insertMath(editor, t);
  return editMath(editor, formula.kind, formula.node, formula.pos, t);
}

export const Mathematics = TiptapMathematics.extend({
  addOptions() {
    return {
      ...this.parent?.(),
      button: ({ editor, t }: ButtonContext) => ({
        component: ActionButton,
        componentProps: {
          action: () => void openMath(editor, t),
          isActive: () => editor.isActive('inlineMath') || editor.isActive('blockMath'),
          icon: 'Latex',
          tooltip: t('editor.math.tooltip'),
          toggleLook: true,
        },
      }),
    } as unknown as MathematicsExtensionOptions;
  },
});

/** `getEditor` is a getter because the editor does not exist yet when this is built. */
export function createMathematics(getEditor: () => Editor | null, t: TFunction) {
  const onClick = (kind: MathKind) => (node: ProseMirrorNode, pos: number) => {
    const editor = getEditor();
    if (editor) void editMath(editor, kind, node, pos, t);
  };
  return Mathematics.extend({
    addProseMirrorPlugins() {
      const editor = this.editor;
      const editOnEnter = new Plugin({
        props: {
          // Why a DOM handler and not a keymap: editor/CLAUDE.md, Other extensions.
          handleDOMEvents: {
            keydown: (view, event) => {
              if (!view.editable || event.isComposing || !isPlainEnter(event)) return false;
              if (selectedFormula(editor)?.kind !== 'inlineMath') return false;
              event.preventDefault();
              void openMath(editor, t);
              return true;
            },
          },
        },
      });
      return [...(this.parent?.() ?? []), editOnEnter];
    },
  }).configure({
    katexOptions: { throwOnError: false },
    inlineOptions: { onClick: onClick('inlineMath') },
    blockOptions: { onClick: onClick('blockMath') },
  });
}
