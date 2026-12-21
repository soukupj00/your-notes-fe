# CLAUDE.md - `src/components/editor` (TipTap editor)

How the rich-text editor is built.
The extension and toolbar pattern is fixed by [ADR 0004](../../../docs/adr/0004-canonical-editor-toolbar-pattern.md) and [ADR 0011](../../../docs/adr/0011-toolbar-items-and-families.md).

```mermaid
flowchart LR
  Ext[extensions/: each owns its button] --> Build[extensions/build.ts: every mounted extension]
  Build --> Editor[editor.tsx]
  Reg[toolbar/registry.ts: Toolbar Item ids] --> Bar[EditorToolbar]
  Reg --> Slash[SlashMenu]
  Reg --> Settings[ToolbarLayoutEditor in Settings]
  Layout[the user's Layout per Width Class] --> Resolve[resolveLayout] --> Bar
  Editor --> Bar
```

## Structure

- `editor.tsx` - the `Editor` component.
- `extensions/formatting.ts` - the one-button marks and blocks, as declarations.
- `extensions/<Name>/` - an extension with more than its declaration (a node view, a plugin, a coordinator), as `<Name>.ts` beside what it needs; importers name the file, not the folder.
- `extensions/build.ts` - every extension the editor mounts, in one function, so the registry's tests resolve ids against the real set.
- `extensions/attachments/` - what the five attachment nodes share.
- `toolbar/` - the customisable toolbar.

### `editor.tsx`

**`content` is not a controlled value.**
It is read once, at creation, and every later change reaches the document through a `setContent` effect.
That `setContent` is not an edit, so it stays out of the undo history and fires no `onUpdate`: otherwise Undo on a freshly opened Note emptied its Body, and merely opening one saved it.
The editor is never recreated, and TipTap re-checks its options on every render: any option that fails reference equality costs a full ProseMirror view pass on top of the keystroke's own.
So the extensions array and `editorProps` are memoised and nothing in them may be reactive.
A live value reaches a built extension through `useLatest`, a stable getter over a ref, and a consumer must call `t()` lazily, never store its result at build time.
The "Editor content syncing" tests are the guard.

On a phone the note bar's controls (Label, Share, Reminder, colour, pin, the moves) are pinned with the format toolbar in one sticky dock above the keyboard, because labelling a Note or setting its Reminder while typing is common and the bar sat out of reach below the text.
The controls are one row that never wraps, so the dock costs one row of about 50px over the toolbar alone; on a phone the Label trigger is an icon for that, and a screen too narrow for the row scrolls it sideways.
The label pills are left in the flow above the dock, so a Note with many labels pins no more than one with none.
A label picked from the pinned trigger scrolls its pills into view (`useNoteLabels`); one a Sync adds does not.
The dialog hands both in (`footer` for the pills, `pinnedFooter` for the controls) instead of rendering them after the `Editor`, because a sticky element cannot leave its parent's box.
The dock owns the bottom edge: its background reaches through the side gutters, and its padding holds the home indicator and `--keyboard-inset`.
What scrolls under it fades out over the dock's top edge, so a pill or a line cut there reads as scrolled away, not clipped.
Its height is measured once and published as `--editor-dock-height` (`publishHeight`, as the navbar's `--nav-height`), and three things keep clear of the dock through it: the sheet's `scroll-padding-bottom` for focus and `scrollIntoView`, ProseMirror's caret scroll (`caretScrollClearOfDock`, since ProseMirror ignores scroll padding), and the checklist drag's bottom edge.
Where the sheet pins the dock, the `Editor` renders it last rather than first, so Tab and a screen reader meet body, pills, note bar and toolbar in the order the screen draws them; CSS `order` would move only the pixels.

### `ActionButton`

The shared toolbar button (`src/components/ui/ActionButton.tsx`).
Five things to know before adding a button:

- **A menu row's name comes from context** (`MenuRowLabelProvider`), not a prop, because half the leaves are custom components that wrap an `ActionButton` and could never be handed a label.
- **The keyboard shortcut is drawn only in the tooltip**, once there is a keyboard (ADR 0028), never on a menu row; on the bar assistive tech hears it through `aria-keyshortcuts` either way.
- **Active styling is a class**, not only `data-[state=on]`, because a popover trigger overwrites `data-state` with its own.
- **`toggle` is for on/off buttons only**: its `aria-pressed` follows `isActive`.
  A popover or sheet trigger (it says `aria-expanded`) and an action such as Clear take `toggleLook`, the same look with no pressed state.
- **On the bar it is one of the toolbar's arrow-key stops** (`ToolbarRowItem`, which the font selects use too), and its `disabled` is `aria-disabled`: an unavailable button keeps focus and its stop, and refuses the press itself.
  The bar is a Radix `Toolbar`: one Tab stop that comes back to the last item used, the arrows, Home and End.
  Focus that lands on the bar itself goes on to its current item: Radix lets it rest there after any press inside the bar, because a pressed button need not take focus (Bold hands it to the text).

## Pattern A

The common case is the upstream TipTap extension plus a `button` option, built by `withButton`:

```ts
export const Bold = withButton(withoutKeys(TiptapBold, ['Mod-b', 'Mod-B']), ({ editor, t }) => ({
  component: ActionButton,
  componentProps: {
    action: () => editor.commands.toggleBold(),
    isActive: () => editor.isActive('bold'),
    icon: 'Bold',                       // string key into icons.ts
    tooltip: t('editor.bold.tooltip'),
    toggle: true,
  },
}));
```

- An extension whose button is not an `ActionButton` (a colour picker, a font select, the link picker) calls `.extend()` itself and types its option `ButtonView<typeof ThatComponent>`.
- A `button` may return an array: Heading yields H1-H3, History yields undo and redo.
- `icon` is a string key into `src/components/icons/icons.ts`; never import a Lucide component into a button config.
- A new toolbar button is always an extension's `button`, never a toolbar-side list.
- `withoutKeys` drops the upstream keys, because the editor binds no command key of its own ([ADR 0026](../../../docs/adr/0026-shortcuts-are-one-preference-matched-by-one-key-name.md)).
  `extensions/Shortcuts/` is the one keymap: it reads the live bindings per key press and runs the action from `EDITOR_ACTIONS`, keyed by the Toolbar Item id.
  `ToolbarLeaf` hands each button its tooltip keys from the same bindings, so a button never declares `shortcutKeys`.

## The toolbar

A **Toolbar Item** has a stable id in `toolbar/registry.ts`, which maps it to its icon, name, family and the extension button it renders.
The same ids are the slash menu's, so the two surfaces cannot drift.

Which Items show is user data: one **Layout** per **Width Class** (`compact`, `wide`), reconciled against the registry by `resolveLayout`.
`ToolbarLayoutEditor` edits a Layout and is mounted twice: in Settings, and in a sheet over the editor opened by the `⚙` Item.
The in-editor path must not navigate, because the dialog may hold an unsaved Draft.
Reordering is `@dnd-kit/sortable` through the shared `ui/SortableList.tsx`.

### The compact default

Compact is one non-wrapping row that scrolls sideways: it sits above the keyboard, so it may not take vertical space from the Note.
Wide wraps.

- The default is undo, redo and four collapsed families.
  Undo and redo are real buttons because a phone has no Ctrl+Z.
  Colour, block, align, font and the `⚙` are off, and stay reachable through the slash menu, a shortcut, or by switching them on.
- The bar is dense: each control keeps its drawn 32px with 2px gaps, packed from the left so undo lines up with the content above it.
  A font select, the one bordered control, keeps 2px more each side, which its hit box takes in (measured from inside its 1px border).
  On a coarse pointer each hit box is 44px tall and as wide as its slot (`.touch-slot`, DESIGN.md's Touch Rule), so neighbours never take each other's taps.
- About nine slots fit a 360px phone (`COMPACT_FOLD_SLOTS` in `foldMarker.ts`): the bar has 336px (the sheet's 328px plus the 8px it pulls left) and a button with its gap takes 34px.
  The marker counts every slot as a button; a collapsed family's trigger (46px) and a font select are wider, so a Layout of those folds sooner than it shows.
  It is a marker, not a limit: going past it is allowed, and Settings shows it so the user configures against the real constraint.
- **The first family is pinned only while the row scrolls**, and that cannot oscillate: unpinning only makes the row narrower.
  This holds only because the pin's wrapper costs zero width.
  With any padding, a row that just fits would overflow once pinned, unpin, fit again, and so latch.
  Once the row has scrolled, its start fades just right of the pin rather than at the bar's edge, which would dim the pin; the fade is positioned out of the flow, so it costs no width either.
  The pin's 1px shadow in the surface colour is not decoration: at a fractional pixel ratio Chrome leaves a device-pixel sliver of the scrolled row showing at the pin's edge.

## Content styling

Content is styled by `@tailwindcss/typography` (`prose`), with three deliberate departures in `globals.css`:

- **Prose's palette is mapped to the theme tokens**, so the editor uses plain `prose`, not `dark:prose-invert`.
- **The plugin's vertical rhythm is replaced.**
  Typography is set for long articles and spent nearly half a Note's height on margins.
  One `--note-block-gap` separates every block, and type comes from the app's body tokens, so the same text is the same size in the editor and on its Card.
- **The rules are scoped to `.prose`, not `.tiptap`**, because a Note has two surfaces, the editor and the Card's preview of the same stored markup, and both must move together.

Checklist rows:

- A row is `flex`, to put the box beside its text.
  That defeats `-webkit-line-clamp`, which is why the Card caps a Checklist's height with `max-height` instead.
- On a coarse pointer the box's hit area is exactly its drawn size, DESIGN.md's one recorded exception to the Touch Rule.
  A larger invisible hit box reached into the text, so a tap on an item's first letters ticked it instead of placing the caret.
  Grow the visible box if mis-taps show up; never restore a hidden halo over the text.
- The reorder grip is drawn at the line's own height so it cannot set the row's height.
  It is always visible on a coarse pointer and appears on hover on a fine one.

## Checklist behaviour

Sinking ticked rows is a CSS `order` rule ([ADR 0013](../../../docs/adr/0013-checklist-sinking-is-presentation-not-storage.md)), so a ticked row is in its new slot by the time the browser paints.
`extensions/TaskList/ChecklistFlip.ts` adds only the travel between the two positions, and **moves nothing in the document**.
It is a plugin rather than an effect because it needs the old geometry just before the view writes the DOM and the new just after.
Do not reintroduce a document mutation here: the stored order is what a Backup and Sync carry, and it is the only record of the order the user typed.

`extensions/TaskItem/` adds the reorder grip in the editable node view only, driven by pointer events so a finger can use it; the stored Body and the Card never carry a grip.
Its `ignoreMutation` must keep treating the row's own attribute changes as non-edits, or a rebuilt node view drops the row from under the pointer mid-drag.
A drag starts only for the primary button of the primary pointer, and Escape cancels it, marked handled on `window` before the Note's dialog would close on it.
A row held near the top or bottom edge of the Note's content box scrolls the Note, faster the further in and on past the edge, up to the scroll's end as it was when the drag began, because the moved row itself grows the overflow.
The edges are the scroller's content box less its scroll padding: on a phone the bottom edge is above the pinned dock and the top edge below the status bar's padding, so a finger has room past both.
A drag whose row is rebuilt under it (a Sync) ends itself on the next frame.
A row is named by its words (`taskItemName`), and its box takes that name through TipTap's `a11y.checkboxLabel`, whose own fallback is English.
The grip is named "Reorder <row>" like a Settings handle, and the extension places two things beside the editor: one hidden hint its `aria-describedby` points at (`aria-description` is not Widely available), and one `role="status"` that speaks a keyboard move.
With Sinking on, the drag and the arrow keys move a row only among the rows drawn beside it, ticked among ticked, and a keyboard move announces the drawn position (`drawnOrder.ts`); the stored order of every other row stays as it was.

List buttons convert the whole list when the cursor is collapsed inside one (`extensions/list-toggle.ts`), because a task list uses a different item type from the other two.

## Attachments

All five kinds (image, audio, video, file, Excalidraw) are custom nodes from one factory, `createAttachmentNode`.

- **The Body stores only an `attachmentId`**, never a `src` or base64.
  The bytes live in the Local Store, and a node view resolves the id to an object URL and revokes it on unmount.
- **Each kind's facts are one row of `ATTACHMENT_SPECS`** (`src/lib/attachments.ts`): MIME prefix, whitelist, size cap, Body tag, picker `accept`.
- **`attachments/insert.ts` is the one path from files to nodes**, for paste, drop, the toolbar, the slash menu and the picker Starts: it validates, derives what the kind needs (a thumbnail, a poster, a duration), stores, and places the node.
  Every failure reaches one error callback, which the editor toasts.
- **File** is never routed from paste or drop: it accepts any type, so they cannot tell it from the other kinds.
  It arrives from the toolbar, the slash menu or the desktop File Start.
- `AttachmentNodeView` draws what the visual kinds share: the delete overlay, the loading pulse, and the missing and not-downloaded placeholders.
- **Known but not downloaded** is a row synced from another Device whose full bytes are still on the server.
  The node view reads the row live, so a download turns it ready without reopening the Note.
  An image shows its thumbnail with a download button; other kinds show a card.
  The Card on the feed never downloads.
- An image's and a video's pixel size is stored at insert, so the box is reserved before the bytes land.
- **Each control is named by its attachment** (`attachmentLabelName`), so two clips in a Note are not two "Play" buttons.
  The app names every recording and drawing alike (`appMadeName` in `src/lib/attachments.ts`), as a browser names every pasted picture and an iPhone every camera shot (`image.png`, `image.jpg`).
  Those are named by their kind and their row's time to the second instead; a drawing's row is its last Save.

### Audio

- A custom player over a hidden native `<audio>`; the element's own events are the source of truth for playback state.
- **The recorder lives in `AudioRecorderHost`**, which the editor mounts whenever it is editable, not in the toolbar button.
  On a phone the button sits inside a collapsed menu, so a recorder living there was not mounted when a voice note started from the speed dial.
  The button is only a request into the coordinator.
- `audioCapture.ts` and `audioAutoplay.ts` are pending-then-fire coordinators outside React, because the host, the Intent and the Note's content mount in no fixed order.
  The capture coordinator hands a request back if the recorder answering it unmounts first, which React StrictMode's mount cycle does in development.
- The recorder checks the microphone permission before asking for a stream, and treats only `denied` as final, because Firefox and Safari cannot answer the query.
- Uploading an audio file goes through the File button; the Audio button only records.
- **Focus follows the take**: it moves to Stop when a take begins, so a screen reader hears it start; Cancel hands it back, and so does Stop without a keyboard, where the text would raise the software one; with a keyboard Stop puts it in the text where the clip lands.
  A Record row in a family menu first closes the menu onto its trigger (`useCloseMenu`), as Escape would and without the fade, because until the menu is gone its focus trap pulls focus back from Stop and it hides Stop from a screen reader.

### Excalidraw

- The scene is a JSON blob with a cached SVG preview; the node view is a passive preview with tap-to-edit.
- Every place that draws a preview (the node view, the Card, the Share Link page) sanitizes it through `lib/drawing-preview.ts`; the Share Link page takes the nodes (`sanitizeDrawingPreviewToNodes`), so a stranger's preview is never parsed twice.
  Excalidraw draws a picture once as a `<symbol>` and places it with `<use>`, which DOMPurify's defaults drop, so plain `DOMPurify.sanitize` loses every picture.
  A `<use>` is kept only outside the definitions and only when it names a `<symbol>` of pictures in the same SVG, so a hostile preview can neither reach outside itself nor nest clones until the tab hangs.
- One shared `ExcalidrawDialog`, lazy-loaded when a drawing first opens, holds the live canvas.
  `ExcalidrawDialogHost` mounts it and commits a Save; `useOpenDrawing` holds which drawing is open.
  `NotesView` lazy-loads the editor in the same way, so neither TipTap nor the drawing engine is in the initial download.
- Excalidraw writes the document's `lang` and `dir` when it mounts and never restores them; `lib/document-language.ts` puts `lang` back (root `CLAUDE.md`, i18n).
- **Commit on Save**: a new drawing creates its Attachment only on Save, and every Save mints a new Attachment and repoints the node, so every blob stays write-once by id for Sync.
  The orphan sweep removes the old one.
- **A dirty Drawing blocks navigation** (`useBlocker` in the dialog): the platform Back pops the Note's history entry and would unmount the Drawing with it, so it goes through the same "Discard drawing?" confirm as Cancel.
  The Drawing has no history entry of its own, so Back never closes only the Drawing.
  - The blocker refuses at once and Discard repeats the navigation with `ignoreBlocker`.
    The router's waiting form (`withResolver`) leaves the URL on the entry behind until the user answers, so a second Back popped a second entry and only one came back.
  - The dialog owns its `beforeunload` listener for a reload or tab close.
    The router's own is skipped once after every `history.back()` of the app's, which closing any Note is.
  - While a Save commits, a navigation is refused without a question and Save is disabled, so the commit lands in a Note that is still open, once.
  - The dialog therefore needs a router around it; a test renders it through `src/test/renderInRouter.tsx`.
- Save and the dirty check read the live elements only: Excalidraw's `onChange` also reports erased ones, flagged `isDeleted`, so a scene drawn and erased again is neither savable nor dirty.
- **The dialog withholds pointer moves above the canvas** during a drag that started on it, with a capture-phase `window` listener.
  The canvas takes pointer capture, so without it a stroke kept extending under the header, hidden but still in the exported image.
- Excalidraw is given no theme and always draws light, so its canvas area pins `color-scheme: light`; the night theme's scheme would put dark scrollbars on its white panels.
- **The dialog sets its own height and overflow**, overriding the shared dialog's height cap and inner scroll, because Excalidraw sizes its canvas to fill the box.
  `e2e/dialog-fit.spec.ts` checks it keeps the whole phone screen.
- **Excalidraw's own dialogs mount in the canvas area** (Help, Mermaid, Reset the canvas; the `data-excalidraw-modal-host` element): `vite.config.ts` rewrites the one line that puts them on `<body>`, where the modal dialog would take their pointer and focus.
  Excalidraw offers no option for it; the rewrite runs in dev and build, and fails loudly if an upgrade moves that line.
  There they also inherit the area's light `color-scheme`.
  They centre on the whole dialog, so on a short screen they overlap its header as they did on `<body>`; making the area their containing block would fix that but move the eye dropper's preview off the cursor.
- **The dialog's entrance does not scale**, and that is load-bearing.
  Excalidraw sizes its canvas from a rect that includes transforms, so opening mid-scale left every stroke off the cursor; the fade is kept.
- The SVG exporter imports Excalidraw dynamically, because importing it eagerly touches a canvas at module scope and crashes under jsdom.
- **Excalidraw's fonts come from this origin**, under `/assets/excalidraw/fonts/`: `vite.config.ts` serves them in dev and copies them into the build, and `EXCALIDRAW_ASSET_PATH` points there.
  Left to itself Excalidraw fetches them from esm.sh, a runtime request to a third party (NFR2), and offline a Drawing's text loses its font.
  The build also drops esm.sh from each font's fallback list, which the Content Security Policy would otherwise report on every open; the build fails if that code moves in an upgrade.
- **The Drawing speaks the app's language**: `ExcalidrawDialog` turns the Locale into Excalidraw's `langCode` (`cs` is `cs-CZ`), which is the only way Excalidraw takes one.
  Excalidraw's own Czech leaves some strings empty, such as "More tools", and shows those in English.
- **Of Excalidraw's language chunks only Czech is precached** (`vite.config.ts`, judged by the modules a chunk holds); its English is bundled.
  A `langCode` for any other language must be added there too, or offline the Drawing falls back to English with a console error.
- **Mermaid's diagram types are not precached** (`vite.config.ts`, the chunks only Mermaid's own dynamic imports reach); the worker caches each on first use, so offline a type never used online shows Excalidraw's load error in the tool.
  Mermaid's entry stays precached: Excalidraw imports it, outside a try, on a paste of text that starts like Mermaid ("timeline for Monday"), and offline without it the paste was lost.

## Text styling

Text colour, highlight, font family and font size ride on the one `textStyle` mark.
The two colour buttons share `EditorColorPickerButton`; the two font selects share `EditorTextStyleSelect`.

### Live color preview

In the custom colour picker a drag only previews the colour, as a ProseMirror decoration (`extensions/color-preview.ts`), and the mark is committed on release.
So a drag is one undo step, not one per mouse move.
The commit goes to the selection captured when the popover opened, without focusing the editor, which would close the popover.

## Other extensions

- **Mathematics** is the bundled TipTap extension: `$$...$$` inline, `$$$...$$$` block, or the toolbar button; clicking a rendered node edits it.
  A formula selected from the keyboard is edited by the Math button or its Shortcut (`openMath`), and an inline one by Enter too.
  Applying a blank answer deletes the formula, as a blank URL removes a link.
  On a block formula Enter keeps adding a line below it, the keyboard's only way past a formula that ends the Body.
  That Enter is a DOM `keydown` handler, not a keymap: ProseMirror skips the Enter keydown on Chrome for Android, and a keymap would also come after a list item's Enter, which splits the line.
- **Typography** skips its rules inside a formula still being typed, before the closing `$$` makes it a math node, or `x^2` and `->` would be rewritten out of the LaTeX.
- **Clear** is not a mark: its button clears nodes and marks.
- **BodyHint** is TipTap's `Placeholder` for the untouched Body ("press '/' for commands").
  `Placeholder` only marks the empty paragraph; the rule that draws the hint is in `globals.css`, and the same words go on the textbox as `aria-placeholder`, because drawn `content` is not text a screen reader can rely on.
  The drawn copy has empty alt text, so the hint is announced once.
  Untouched means one empty paragraph: TipTap's `isEmpty` is also true of blank lines and of a new Checklist's first row, where no hint belongs.
  The same plugin names the textbox ("Note"), because once the Body has text no placeholder stands in for a name.
  The attributes come from a plugin: TipTap spreads `editorProps.attributes`, so a function passed there is dropped.
- **TextPrompt** is how an extension, which is not React, asks for one line of text: Math's formula, and the link Shortcut when no Link button is on screen.
  `askText` resolves with the answer or `null`; `TextPromptHost`, mounted while the editor is editable, shows the dialog.
  Never `window.prompt`: it cannot be styled, and some embedded browsers block it.
- **Intent**: the `Editor` takes the open's Intent (`src/lib/intent.ts`) and acts on it once: start recording, open the drawing, insert the chosen files, play the first clip.

## The editor sheet

`NoteEditorDialog` (`src/components/notes/`) is a full-screen sheet below `sm:` and a centred modal above it.

- Below `sm:` the sheet closes from an app-bar Back arrow and the dialog's X is hidden.
  The X is hidden by a **descendant** selector on its `data-slot`; a child selector silently matches nothing, because the close does not render as a direct child.
  For the same reason the Back arrow is a plain button, not a `DialogClose`, which would carry that `data-slot` and be hidden too.
- Below `sm:` the sheet has no bottom padding: the `Editor`'s pinned dock owns the bottom edge and its insets, so it sits on the keyboard.
- Top and side padding are tighter than the dialog's default, with the safe-area insets added, so the Back arrow never sits under the status bar.
- A Popover inside the dialog that can outgrow the screen is `modal` (the toolbar's family menus, labels, the Reminder).
  The dialog's scroll lock stops wheel and touch scrolling outside its own subtree, and the Popover portals to `body`; a modal Popover brings its own lock, which outranks the dialog's.
  A modal Popover also keeps focus and ignores the first tap outside, so the family menu closes itself when a leaf hands focus back to the text, and leaves focus wherever a leaf has sent it.
- The slash menu mounts inside the dialog, never on `body`.
  A Radix modal sets `pointer-events: none` on `body` and locks scrolling outside its own subtree, so a menu on `body` shows but takes no click, tap or wheel.
  The dialog scrolls and is transformed, which would clip a fixed child, so the menu is a `popover="manual"` shown in the top layer.
- The slash menu never takes focus, or the query could not be typed, so the text owns it while it is open: `aria-controls` and `aria-activedescendant` on the text point at the listbox and its highlighted option.
  `SlashMenu.ts` sets and clears them itself, since ProseMirror rewrites only the attributes it set, and the list unmounts a moment after the menu closes.
  `aria-expanded` is left out: ARIA does not allow it on a textbox, and Chrome drops it.

## Testing extensions

Tests run headless: build `new Editor({ extensions: [...] })` from `@tiptap/core`, drive `editor.commands.*`, and assert `editor.getHTML()` and `editor.isActive(...)`.
Pull a button from the extension's `button` option and assert its props and that `action()` flips `isActive()`.

`extensions/formatting.test.ts` is the template: one table, one row per extension, plus a case for anything only one of them does.
The attachment nodes are tested as tables too, in `extensions/attachments/`; a kind's own test keeps only what is its own.
