# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Open-source self-hosted PWA note-taking app (Google Keep alternative). Mobile-first React SPA with offline support via IndexedDB. Backend sync server is a separate repository - this repo is frontend-only.

## Hard rules

- Comments are for the human developer reading the code, never for agents.
  Agents get their context from the `.md` files (this file, `CONTEXT.md`, `DESIGN.md`, the ADRs, `docs/`), so a comment never briefs an agent.
- Code explains itself first: clean names and small functions say what the code does.
  A comment adds only what the code cannot say: why, a decision (link the ADR), a trap, or a constraint from outside the code.
- A comment is one to three lines.
  An explanation that needs more belongs in the area's `CLAUDE.md`, `CONTEXT.md` or an ADR, with a one-line pointer in the code.
- Never narrate the next line, never explain styling or layout (Tailwind classes), and write no comment where the code is already clear.
- Docs give a developer the high-level picture: what a part is for, the decision behind it and its traps.
  They do not walk the code line by line, and they never cite line numbers, which go stale; name the file or the function.

## Documentation map

- [`CONTEXT.md`](./CONTEXT.md) - domain glossary (canonical meaning of Note, Tag, Attachment, Sync, etc.).
- `PLAN.md` - overall roadmap and milestone order.
- `PRODUCT.md` - who the product is for, its positioning and operating context.
- `DESIGN.md` - **the visual contract.** The `nightshift` direction ("Day desk, night shop"), its tokens, and its Named Rules, which are binding for any UI work. Written from measurement, not impression, so it also records six defects that must be fixed rather than ported.
  These three are working documents kept on the developer's machine, not in the repository.
- [`docs/adr/`](./docs/adr/) - architecture decision records.
- [`docs/architecture/`](./docs/architecture/README.md) - the system described chapter by chapter (architecture, database, sync, server, testing).
- `docs/` is also the source of the VitePress site, published to GitHub Pages from `main` (`docs/.vitepress/config.ts`, `.github/workflows/pages.yml`); agent and thesis-only pages are kept off it by `srcExclude`.
  A page's links must resolve on the site and on GitHub alike, and the build fails on a dead one.
  Every change to an English page needs the matching change in its Czech copy under `docs/cs/`.
- Per-area docs (each folder's `CLAUDE.md` says how the area works):
  [`src/data`](./src/data/CLAUDE.md), [`src/hooks/data`](./src/hooks/data/CLAUDE.md), [`src/components/editor`](./src/components/editor/CLAUDE.md), [`src/context`](./src/context/CLAUDE.md).
- `docs/superpowers/` - agent plans, specs and slice records.
  Git-ignored, so it exists on the author's machine and not in a clone; nothing in the repository may link into it.

## Commands

Package manager is **pnpm**; never npm or yarn.

```bash
pnpm dev          # Vite dev server on :5173
pnpm build        # tsc + vite build
pnpm check        # Biome: lint, format, import sort (applies safe fixes)
pnpm check:ci     # Biome, non-mutating (the CI gate)
pnpm lint         # ESLint: only the React Hooks and typed rules Biome cannot express
pnpm test         # Vitest (unit, component, data)
pnpm test:e2e     # Playwright against `pnpm dev`, at a desktop and a mobile width
pnpm test:e2e:pwa # Playwright against the production build: service worker and offline
pnpm docs:dev     # the docs site; pnpm docs:build is what Pages runs
```

For the Account screens (Settings, `/pair`), run the backend's `pnpm dev` alongside, in the `ni-dip-be` repository checked out next to this one: Vite proxies `/api` and `/health` to port 3000.
The Pairing Link the backend prints points at port 3000, which serves no app in dev, so open its `/pair#<code>` on port 5173.
First Playwright run on a machine needs `pnpm exec playwright install chromium`.
Locally `pnpm test:e2e` reuses whatever already serves its port, so a second checkout running it at the same time sets its own: `E2E_PORT` (default 5173) and, for the PWA run, `E2E_PWA_PORT` (default 4173).
It runs four workers, as more overload the one dev server and tests time out at random; CI runs one worker per job and splits the suite across four jobs (`--shard`).
Both runs start Vite with `NO_API_PROXY` set, so a backend left running on port 3000 never answers a spec, which mocks the server or expects none.
Vitest sees `src/**` only and Playwright sees `e2e/` only.

## Architecture

```mermaid
flowchart TD
  main[main.tsx: builds the Local Store and the HAL client] --> App
  subgraph App[App.tsx - composition root]
    direction TB
    LS[LocalStoreProvider] --> Theme[ThemeProvider] --> Prefs[PreferencesProvider] --> Motion[AppMotionProvider] --> Pwa[PwaInstallProvider] --> View[ViewModeProvider] --> Account[AccountProvider] --> Router[RouterProvider]
  end
  Router --> Root
  subgraph Root[routes/__root.tsx]
    direction TB
    Tour[TourProvider] --> Sync[SyncProvider] --> Layout[Layout: nav shell + route outlet]
  end
  Layout --> Views[NotesView and pages]
  Views --> Hooks[hooks/data]
  Hooks --> Store[(LocalStore: Dexie or memory)]
  Sync --> Store
  Sync --> Remote[Remote: HAL client to the server]
```

What each provider does is in [`src/context/CLAUDE.md`](./src/context/CLAUDE.md).

### Data layer (`src/data/`, `src/hooks/data/`, `src/models.ts`)

All persistence goes through the `LocalStore` interface ([ADR 0020](./docs/adr/0020-the-local-store-seam.md)).
The default implementation is Dexie/IndexedDB, and Dexie is imported nowhere outside `src/data` (Biome enforces it).
Components read and write through the hooks in `src/hooks/data/`:

- `useNoteFeed` - the one feed query: lifecycle and tag scoping plus fuzzy ranked search.
- `useNoteActions`, `useTagActions`, `useAttachmentActions` - the mutations.
- `useTags`, `useTag`, `useTagsForNote`, `useNoteAttachments`, `useNoteOwed` - live reads.
- `useBackup`, `useSaveBackup`, `useBackupFirst`, `useEraseDevice`, `useEraseAllData` - the whole-store acts: a Backup out or in, erasing the Device at sign-out, and "Delete all data" in Settings > Data, which erases the Preferences too.
  "Delete all data" is offered whenever the Device is not signed in; signed in, the Data page points to Sign out.
  A store still attached to an Account (`useAttachedAccount`) adds a warning to its confirm that unsynced changes go too, and hides the footnote that a Backup is the only other copy.

Only these hooks, the providers in `src/context` and the composition points (`main.tsx`, `App.tsx`, `src/test`) call `useLocalStore()`.

State that lives in the URL, not in a context:

- **Search and filters** are typed TanStack search params (`q`, `sort`, `dir`, `tags`), validated by `src/lib/note-search-params.ts` and read through `useNoteSearchState()`.
- **The open Note** is the `note` param ([ADR 0014](./docs/adr/0014-the-open-note-lives-in-the-url.md), `useOpenNote()`), so the platform Back button closes the editor.
  A Note's id is minted when its editor opens, not on first save: the id is the dialog's React key, so swapping it mid-session would remount the editor under the user's cursor.
- **The open toolbar group** in Settings is the `group` param of `/settings/toolbar`, so Back closes it; the sheet over the editor keeps its own.

Two objects travel with an open Note:

- An **Intent** (`src/lib/intent.ts`) is the one-shot half of an open: begin recording, open the Drawing, insert chosen files, begin as a Checklist, play the first clip.
  `useOpenNote` keeps it in React state and spends it when the open ends, so a reload, Back or Forward never repeats it.
- A **Draft** (`src/lib/draft.ts`) is the Editor's working copy.
  `createNoteDraft` owns the Note's row: it is earned on the first real change or the first act that needs one (a label, a colour, an Attachment, a Reminder), through one write queue the autosave and every act share.
  Its `close` purges an empty Note or sweeps the Attachments the Body dropped.
  The dialog builds one Draft at mount and hands it to the note bar, labels, share, reminder and the Editor.

```mermaid
sequenceDiagram
  participant U as User
  participant D as NoteEditorDialog
  participant Dr as Draft
  participant S as LocalStore
  U->>D: opens a new Note, a fresh id in the URL
  D->>Dr: createNoteDraft({ id, isNew })
  U->>D: types
  D->>Dr: save(header, body), debounced
  Dr->>S: create the row (first change), then update
  U->>D: adds a label / colour / Attachment
  D->>Dr: ensureSaved()
  Dr->>S: create the row if it has none
  U->>D: closes
  D->>Dr: close(header, body)
  Dr->>S: last save, then purge if empty or sweep dropped Attachments
```

### Editor (`src/components/editor/`)

Built on **TipTap v3**; see [`src/components/editor/CLAUDE.md`](./src/components/editor/CLAUDE.md).
The short version:

- Every toolbar button is owned by its extension (Pattern A, [ADR 0004](./docs/adr/0004-canonical-editor-toolbar-pattern.md)): the upstream extension plus a `button` option, built by `withButton`.
- One-button marks and blocks are declarations in `extensions/formatting.ts`; anything with more (a node view, a plugin) gets a folder `extensions/<Name>/`.
- The toolbar is a registry of Toolbar Items the user can reorder and switch off ([ADR 0011](./docs/adr/0011-toolbar-items-and-families.md)).
- `icon` is a **string key** into `src/components/icons/icons.ts`; add new icons there.

### Routing (`src/routes/`)

**TanStack Router** with file-based routing ([ADR 0008](./docs/adr/0008-tanstack-router-over-react-router.md)).
`src/routeTree.gen.ts` is generated and committed: never edit it.
Route modules stay thin: they pick a scope and a title and delegate to `NotesView` or a page in `src/pages/`.

Routes: `/` (active feed), `/archive`, `/trash`, `/labels`, `/tag/$id`, `/settings` (a home whose rows open `/settings/general`, `/toolbar`, `/quick-capture`, `/data`, `/account` and `/shortcuts`), `/pair` (where a Pairing Link lands; the code rides in the fragment) and `/share/$token` (a Share Link's read-only page).
The four feed routes share one `validateSearch`.

`/share/$token` is opened by strangers, so it renders bare: no shell, no Tour, no sync loop, an in-memory Local Store and no Account.
It writes nothing to the viewer's IndexedDB and never asks the server for a Session.

### Nav shell (`src/components/layout.tsx`, `src/components/nav/`)

The shell is the vendored shadcn `Sidebar` ([ADR 0010](./docs/adr/0010-shadcn-sidebar-as-nav-shell.md)): an icon-collapsible sidebar from `sm:` up, a left drawer below it.
Until the user toggles it the sidebar follows the width, collapsed below 1024px (`useSidebarOpen`), so a tablet's Feed header keeps one row.
`navItems.ts` is the single list of destinations, so the two cannot drift.
The phone's drawer closes on any navigation, Back and Forward included (the mobile `Sidebar`); closed without one, it hands focus back to its opener.
Settings is not a sidebar destination; the topbar gear is its one entry point.
A Settings subpage goes back up through the app bar's Back below `sm:`, and from `sm:` up, where that bar is gone, through the link above its title (`SettingsFrame`).

**Quick capture** is one list of Starts (`notes/quickCaptureActions.ts`) rendered two ways: a `＋` speed dial on mobile (`QuickCaptureBar`) and inline icons on the desktop "Take a note" bar.
That bar keeps its whole prompt and shows the Starts that fit, measured before paint (`useStartsThatFit`); the rest wait, in order, behind a ⋯ menu.
The prompt turns through its copies once per page load, to keep the motion short (WCAG 2.2.2), and only while the bar is shown and where its longest copy leaves room for every Start; otherwise, and after that round, it rests on "Take a note…", the button's name.
Their order and the dial's side are Preferences.
Each Start carries at most one Intent.
Image and Camera are picker Starts: `useStartPicker` opens the OS picker inside the tap itself, because the tap's user activation does not survive the route change to the editor.
A desktop browser ignores `capture`, so for a Fine pointer the desktop bar shows File (any file, inserted as a File attachment) in Camera's slot.
From `sm:` up the navbar's search box sits over that bar at one shared width, `--feed-column` (`globals.css`), measured in two containers of equal width; where it would get less than 20rem (an open sidebar at 768px), the `feed-row` variant gives search a row of its own.
Below `sm:` every feed keeps the Feed's one sticky row, so search, Sort and View never scroll away; Archive, Trash and a label are named by a legend on the search box's top edge, with the drawer's own icon or the label's dot (`SearchInput`'s `scope`, `useTopbar`'s `glyph`).
Keyboard affordances (shortcut chips and hints, the new-note key, the Shortcuts page) follow `useKeyboardAffordances`: a Fine primary pointer (never `any-pointer`, which Firefox for Android answers wrongly), or a hardware key pressed this session ([ADR 0028](./docs/adr/0028-a-hardware-key-earns-keyboard-affordances.md)).
The **new-note key** (`N` by default; a Shortcut the user changes or clears in Settings, for WCAG 2.1.4) is the same act as clicking the bar, so `NotesView` listens for it only where the bar is shown; it asks at the press, so a tablet's first N both arms the Shortcuts page and opens a Note.
It and the search key are matched by `isAppShortcut` (`lib/app-shortcut.ts`) on the one canonical key name (ADR 0026), and never fire inside a dialog or menu, while a modal such as the Welcome is open, or, as a bare key, in a field.

**Insets.**
The four safe-area insets are named once in `globals.css` (`--safe-top` and friends) and are always added to the design's own spacing, never substituted for it.
They need `viewport-fit=cover` in `index.html`; to see a phone's insets on a desktop, override the four variables on `:root`.
The page's side gutter, 1rem plus the inset, is `--page-gutter-left` and `--page-gutter-right`: the feed, the floating bar and the phone's Note sheet sit inside it, and the phone's label filter row bleeds through it to the screen edge.
The software keyboard is `--keyboard-inset`, published by `useKeyboardInset` from `window.visualViewport`, because iOS draws the keyboard over the page instead of resizing it.
It is a CSS variable rather than React state so the editor does not re-render on every frame of the keyboard's slide.
A view's floating action sits at the distance in `floatingBottomBar.ts`, shared with the speed dial because both land in that corner.
The view that floats one also adds its bottom clearance (`FLOATING_BOTTOM_BAR_CLEARANCE`, in `NotesView`), so the shell keeps no list of such routes.
It also carries `data-under-floating-bar`, which gives the root a phone's `scroll-padding-bottom` (`globals.css`), so a control reached by Tab scrolls clear of the bar too.
The root's `scroll-padding-top` does the same under the sticky navbar from its measured height, `--nav-height` (`publishNavHeight`), because that height changes with the route, the width and the search row.

**Checklists on a Card** are ticked by tapping the box or the words (`lib/point-over-text.ts`); press-and-hold opens the Note (`lib/long-press.ts`).
The stored `<label>` wraps only the box, so `NoteBody` names each box by its item's words as it renders (`nameChecklistBoxes`).

**A11y.**
Every view renders an `<h1 tabIndex={-1}>` and focuses it when a navigation mounts the view (`useFocusAfterNavigation`), so a navigation moves focus to the destination heading.
In the feed views that heading is `sr-only`.
Its text also titles the document, "Archive - YourNotes" (`useDocumentTitle`); the Feed is "YourNotes" alone.
A cold start focuses nothing, so the first Tab reaches the skip link; a redirect before any view has shown is still the cold start (`lib/navigation-journey.ts`, which the root route starts).
Back to the Settings home focuses the link that opened the page the user left, a row or the account card, instead of the heading.
The Feed's status region (`useFeedAnnouncement`) speaks only after the user searches, filters or sorts, once the change settles; never on mount, a sync, a move to another view, or under an open Note.
A Card is an `article` named once, by its title, else its first line, else its first attachment's kind (`untitledCardName`), and every control on it adds that name after its own label (`labelledWith`), so twenty Cards do not offer twenty buttons named "Archive".
A Card's body is capped at six lines and clips (`overflow: clip`), so neither focus nor find in page can scroll it.
What the cap hides that takes focus, a checklist row (one it cuts through included), a link or a code block, is `inert` (`cards/cardCap.ts`), so Tab and a screen reader skip it and a tap there opens the Note; it is remeasured whenever the body is rebuilt or resizes, and a control that holds focus is marked only once focus leaves it.
A tooltip does not describe its trigger (`TooltipTrigger`): each one repeats its control's name, or on the pin the next act, which `aria-pressed` already says; a tooltip that says more needs the trigger's own `aria-describedby`.
A button repeated down a Settings list carries its row's label ("Remove Phone"), and a Settings row with `controlId` makes its label the control's `<label>` and its description the control's description.
Anything that leaves while it holds focus hands focus on through one hook, `useFocusAfterLeave` (`src/hooks`): to the first of its neighbours that takes it, else a fallback, once it has gone and only if focus fell to `body`, so focus the user has moved meanwhile stays; with focus in a dialog still fading out, it waits for the dialog to go.
A removed Device or a stopped Share Link hands focus to the same button of the next row, else the previous one's, else Add a Device or the "None shared" line (`useFocusAfterRowLeaves`).
A `ConfirmDialog` without a trigger of its own hands focus back on close to what opened it, or to the menu's button when a menu row did, and keeps its words while it fades out.
An opened Note focuses its title, or, without a hardware keyboard, its `sr-only` heading, so the software keyboard stays down and focus never stays behind the modal.
A button busy with its own press is `aria-disabled`, never `disabled`, which sends focus to `body` in Chrome; `Button` refuses the click itself, unseen by its ancestors and a form's implicit submission included, and a plain `<button>` checks `busy` in its handler.
Only the click is refused, so a Radix trigger that opens on pointer down (a dropdown menu) keeps `disabled`.
`disabled` stays for a button unavailable for another reason (no date picked, the Tour already running).
The editor toolbar is the exception: every unavailable control on it is `aria-disabled` (`ActionButton`), so its arrow keys still reach it.
While a Note's dialog hides the page, `NotesView` holds focus off the page until the dialog takes it, and hands it back to the opener on close (`useOpenerFocus`): Chrome ignores an `aria-hidden` set over focus for the rest of the page load.
A Card that leaves its view while it holds focus (its own controls, a dialog it opened, or the open button the closing Note handed focus back to) passes focus to the Card that followed it, else the one before it, else the view's heading (`useFocusAfterCardLeaves`).
It acts on the Card's removal, which comes after its exit ends; a Note moved by a Sync or another tab while focus is elsewhere takes no focus.
When the Card is gone before the Note's dialog closes, `useOpenerFocus` applies the same rule to the Cards that were beside the opener.

### Tags (`src/components/tags/`, `src/pages/labels.tsx`)

`NoteLabelTrigger` is the one place labels are assigned, on one row with the Note's controls.
`NoteTagPills` draws the Note's labels on a line of their own above that row, scrolling sideways, so however many labels a Note carries the controls stay on one row.
On a phone the row is pinned above the keyboard with the format toolbar and the pills stay in the flow (`src/components/editor/CLAUDE.md`).
Both are fed by one reader of the Note's labels, `useNoteLabels`, which labels after `draft.ensureSaved()`, so a Draft earns its row on its first label.
The picker (`TagPopover`) keeps its filter field in place and scrolls only its list, so with little room above a phone's keyboard the field never leaves the screen.
`TagPills` renders a Note's labels read-only on the Card, tinted from the shared Note and Tag palette (`lib/note-colors.ts`).
On a label's page the Cards leave that label off (`omitTagId`), so the three places and the `+N` count only the others; any other label picked in the filter row stays on, since its chip shows what matched.
`/labels` is the manage view: create, order (drag or Arrange), rename, colour, merge, delete.
A label deleted or merged there hands focus to the next row's drag handle, else the previous one's, else the new-label field, or the heading where keyboard affordances are off, so no software keyboard rises; focus the user has moved meanwhile stays.
Every reorderable list shares `ui/SortableList.tsx`: a handle drags, moves by keyboard, or, tapped without a drag, opens Move up and Move down for anyone who cannot drag ([ADR 0011](./docs/adr/0011-toolbar-items-and-families.md), decision 12).
The Label order ([ADR 0027](./docs/adr/0027-label-order-is-a-synced-fractional-position.md)) lives in `lib/label-order.ts`; `useTags` and `TagPills` sort through it, so every list of labels agrees, and a new label in a custom order takes its alphabetical place.

### Reminders (`src/lib/reminder*.ts`, `src/lib/hand-off.ts`, `src/components/reminders/`)

A Reminder is two fields on the Note, `remindAt` and `repeat` ([ADR 0021](./docs/adr/0021-reminders-are-handed-off-to-the-calendar.md)).
**The app never notifies**: a web app without push cannot fire anything while closed, so the alarm belongs to the user's calendar.

- Setting a Reminder is handing it off.
  `useNoteReminder` earns the Draft's row, builds the `.ics` (`lib/reminder-ics.ts`), calls `handOff` (share where files can be shared, otherwise download), and only then writes the fields.
  A dismissed share sheet writes nothing, and the bell is lit after the write, not before: a lit bell over a failed write would promise an alarm nothing recorded.
- `remindAt` is a **local wall-clock string** (`YYYY-MM-DDTHH:mm`), the one exception to the ISO-timestamp rule, so 09:00 stays 09:00 across a DST change.
- `reminderOf` (`lib/reminder.ts`) is the one gate every reader goes through.
  It validates the fields (a backup's are unvalidated) and stops returning a one-shot more than 24h past.
  That lapse is a way of showing, never a write: no timer, and nothing bumps `updatedAt`.
- A past one-shot's chip is struck through, not faded, because fading fails contrast at the label's size; the past state is also in its accessible name.
- The bell carries the chip's words as its name (`reminderName`), not `aria-pressed`: it opens the popover and toggles nothing.
- The popover's two actions are stacked, because side by side they are wider than the popover in Czech.
- A passed one-shot time disables the primary rather than failing on submit; its line is a live region and the description of the date and time fields, so the reason is heard where it is fixed.

### Backup (`src/lib/backup.ts`, `src/components/settings/`)

The whole database exports to a `.zip`: a `manifest.json` plus one entry per Attachment blob.

- Putting a Backup back is an Import ([ADR 0019](./docs/adr/0019-import-replaces-restore.md)): it adds to what the app holds and empties nothing.
  `importBackup` hands the rows to the store's `importAll`, one transaction; what it writes is owed to the server like any other write.
- A Note the app already holds is overwritten by the file's version; a Tag it holds (by id, or by name ignoring case) and an Attachment it holds stay as they are.
- `parseBackupZip` is the only validation gate and never writes, so an unreadable archive is rejected before a Note is touched.
  The confirm dialog offers "save my current data first", checked by default, unless the Device holds no Note, Tag or Attachment (`LocalStore.isEmpty`); `useBackupFirst` is that offer, shared with "Delete all data".
  "Delete all data" never erases on an unconfirmed save: it asks the user to check the file landed and confirm again.
- Saving asks for the destination **before** the bytes are built (`requestSaveTarget`), because the file picker needs the click's user activation.
  On the Firefox and Safari fallback it reports `confirmed: false`, and the UI must not claim the file landed.
- The three export buttons share `useSaveBackup()` (`hooks/data`), one act over `exportBackup(store, suffix)` (`lib/export-backup.ts`); a file reaches the browser through `downloadBlob` (`lib/download.ts`), which the Reminder Hand-off shares.
- Manifest rows are validated loosely, so unknown future fields survive a round trip.
- Preferences are not in a Backup; they are a Device fact.

### Theming (`src/styles/globals.css`, `src/context/`)

Colours are **OKLCH** custom properties in `globals.css`, the single token source for light and dark.
`ThemeProvider` is a custom provider (not `next-themes`): it persists the choice under its own `localStorage` key and toggles the `light`/`dark` class on `<html>`.
`public/theme-boot.js` sets that class before the first paint, so it must change together with the provider (`src/context/CLAUDE.md`).

Preferences are read synchronously from `localStorage`, so the first render already has the user's choices.
Every Preference and device choice lives in this origin's `localStorage` or `sessionStorage` and nowhere else, because "Delete all data" (`useEraseAllData`) clears both whole rather than a list of keys; one kept anywhere else would survive it.
Those the stylesheet has to act on are stamped onto `<html>` by `DocumentPreferences`: the `cvd` class, `data-density`, `data-reduced-motion` and `data-sink-checked`.
Every other Preference is read by the component that spends it.
A Settings row that shows and writes one boolean Preference is a `PreferenceSwitch` bound to its key; a choice of a few is `PickerTiles`.
Reduce animations is one switch over a three-way Preference: it shows the OS setting until touched, then writes `always` or `never`.

Size in rem, not px: on a large screen the root font steps up (`globals.css`, DESIGN.md Layout), and only rem grows with it; the Masonry columns read the root font for the same reason.

The 44px Touch Rule has two mechanisms that are not interchangeable: `.touch-target` grows a control to 44px (an icon button), `.touch-reach` gives it a 44px hit box and leaves its size alone (a switch, whose shape is part of what it says).
A third, `.touch-slot`, is for a control on a dense bar (the editor toolbar): it keeps the drawn size and gives a hit box 44px tall and as wide as its slot.
`.touch-target` is a base-layer rule, so a `min-w-*` or `min-h-*` utility on the same control outranks it (the Radix `Toggle`'s `min-w-8`); such a control takes `coarse:min-w-11 coarse:min-h-11` instead.

Sonner's stylesheet is unlayered, so no utility reaches a toast: the toasts take the theme through Sonner's own colour variables (`ui/sonner.tsx`), and what those miss is an unlayered rule in `globals.css`.

### Onboarding (`src/lib/tour/`, `src/context/TourProvider.tsx`, `src/components/tour/`)

Onboarding is two guides ([ADR 0024](./docs/adr/0024-a-welcome-at-launch-the-tour-in-settings.md), which supersedes ADR 0023 and 0015).
The **Welcome** (`components/tour/Welcome.tsx`) is one overlay at first launch whose marks point at capture and the Settings gear; one press dismisses it.
The three-step **Tour** is offered on the first visit to Settings and points at the real Settings page; the user presses only Next, Back or Skip, and stays in Settings.
Neither creates or changes Notes.

- **Nothing in `src/lib/tour/` imports `driver.js` or React.**
  That is what makes the steps, targets and inert marking testable; `TourProvider` alone knows the spotlight library.
- **The Tour never navigates**, so any navigation is the user leaving and ends it.
- **Everything except the popover is `inert`** for the Tour's lifetime (`lib/tour/inert.ts`), kept as a standing rule by a `MutationObserver` because what portals to `body` can mount later.
  An element that was already inert is never released.
  The Welcome needs no such rule: it is a native modal `<dialog>`, and the top layer makes the rest inert.
- **Settings anchors** are the Settings home's Editor toolbar, Quick capture and data rows (`data-tour` on `SettingsLinkRow`, declared in `src/pages/settings/index.tsx`), so no subpage knows the Tour exists.
  The Tour is offered on the home only; a first visit straight to a subpage waits for the home.
  The data row renders on every Device, so every step has a cutout.
- **Targets** resolve to the first match with a non-zero rect (`lib/tour/targets.ts`), because several surfaces are mounted twice with CSS hiding one.
- **Waiting is on a DOM condition, never a timer** (`lib/tour/waitFor.ts`): `waitForTarget` for something to arrive on screen.
  The Settings targets also need the home's `data-settled`, set once the server has answered: the home's top card mounts then and moves every row, and driver measures a cutout only once.
- `welcomeSeenAt` and `onboardingSeenAt` are stamped when each guide is **offered**, not on completion, which would re-arm it after every reload.
- Both are verified by `e2e/onboarding.spec.ts` at two breakpoints, not by Vitest: jsdom measures every element as 0x0.

### i18n (`src/i18n.ts`)

**i18next** with browser language detection; translations are in `public/locales/<lng>/translation.json`, falling back to `en`.
Numbers and dates go through `src/lib/format.ts` with the app language passed in.
`src/i18n.test.ts` gates the bundles against each other: the same keys in every locale, and every key the Tour, the Welcome and the Settings home compose at render time.
The language is a Device fact like every Preference (not in a Backup, not synced), but i18next's detector keeps it in `localStorage` itself, not `PreferencesProvider`.
Settings uses a Select for it because the list outgrows a segmented control.
`<html lang>` follows the app's language and is held there (`lib/document-language.ts`), because Excalidraw rewrites it whenever a Drawing mounts; each language's name carries its own `lang`.

### Path alias

`@/` resolves to `src/`. Use it for all internal imports.

## Tooling & CI/CD

Decisions: [ADR 0005](./docs/adr/0005-biome-replaces-eslint-prettier.md) (Biome), [ADR 0006](./docs/adr/0006-ci-cd-and-container-image-distribution.md) (pipeline).

- **Biome** lints, formats and sorts imports (`biome.json`); it does not format Markdown or YAML.
  **ESLint** stays for the React Hooks and typed rules Biome cannot express, and nothing else.
- **Pre-commit** (husky + lint-staged) runs `biome check --write` and ESLint on staged files; safe fixes are applied, the rest block the commit.
- **Toolchain:** Node 24 (`.nvmrc`), pnpm through corepack.
- **Content Security Policy:** the build adds it to `index.html` as a `<meta>` (`vite.config.ts`; why each source is allowed: `docs/architecture/05-server.md`).
  `pnpm dev` has none, so a library that needs a new source fails only against the build.
  `csp.spec.ts` (`pnpm test:e2e:pwa`) watches for violations while a Note and a Drawing with text are made; other features are checked by hand against `pnpm build && pnpm preview`.
- **GitLab pipeline** (`.gitlab-ci.yml`): `quality` (Biome, typecheck) → `test` (Vitest, Playwright) → `build` → `publish`.
  On the default branch and tags it builds the `Dockerfile` image, smoke-tests it and tags it `latest` or `vX.Y.Z`; the backend image builds FROM it.

## Development methodology: pragmatic TDD

Red → green → refactor, applied per layer ([ADR 0003](./docs/adr/0003-testing-stack-vitest-and-playwright.md)):

- **Test-first** for pure logic, the data layer, hooks and component behaviour; for a user flow, write the Playwright test before the feature.
- **Build-then-test** for purely visual layout; afterwards lock behaviour and accessibility (roles, labels, keyboard), not pixels.
- Every extension, data hook and user flow lands with its tests in the same change.
- Near-identical tests are one table-driven test.

## Key conventions

- **Style** ([ADR 0022](./docs/adr/0022-interfaces-and-closures-not-classes.md)): interfaces and closure factories, never classes.
- **Icons:** string keys in `src/components/icons/icons.ts`; never import Lucide icons into an extension's button config.
- **New TipTap extensions:** `withButton(Upstream, ctx => view)`; see the editor's `CLAUDE.md`.
- **DB schema changes:** increment the Dexie version in `src/data/dexie/db.ts` and add a migration if existing data must be preserved.
- **Dates:** ISO strings (`.toISOString()`); `remindAt` is the one exception.
- **Ids and timestamps:** ids are minted only by `mintId` in `src/lib/rows.ts`.
  Every Note, Tag, NoteTag and Attachment is born through one of its factories, which stamps both timestamps; a later write stamps `updatedAt` itself.
- **An effect that awaits:** `useAsyncEffect(effect, deps)` owns the cancel flag; the effect writes state only while `alive()` is true.
- **A user-started call that toasts its outcome:** `useAction()` gives `busy` and `run(act, { success, failure })`; the button takes `aria-disabled={busy}` (A11y above).
- **A lifecycle move (pin, archive, trash, restore):** `useUndoableLifecycle()`, which toasts its undo; the Card and the open Note both go through it.
- **A toast with a button (an Undo, Show conflicts, Reload):** `actionToast` (`lib/action-toast.ts`), which holds it until no modal is open, because under one its button can be neither pressed nor reached; a toast without a button is plain `toast`.
  A modal is a native modal `<dialog>` (`:modal`, the Welcome) or whatever carries `aria-modal="true"` (`lib/modal.ts`): `ui/dialog.tsx` and `ui/sheet.tsx` set it on every modal, the Tour's popover on its own.
  A toast leaves after 3 s, paused while the pointer is over it; an Undo with no other way back (an Arrange, a toolbar reset) stays 10 s (`SOLE_UNDO_MS`), and the signed-out and Reload toasts until closed.
  Such an Undo has a fixed id, so a newer one replaces it, and a later edit of the same data closes it (`dismissActionToast`, held or shown), because its snapshot would drop that edit.
  Every toast has a close button.
  A toast with a button already on screen hides while a modal is open (`globals.css`), and on a phone toasts stand above the floating ＋ or pill (`--toast-bottom`).
- **Tailwind v4:** CSS-based config in `globals.css`, no `tailwind.config.js`.
  `cn` (`lib/utils.ts`) is told the app's own type sizes, shadows and radii, so a new `--text-*`, `--shadow-*` or `--radius-*` token joins its list there; `utils.test.ts` fails until it does.
- **Browser support:** anything a feature depends on must be Baseline Widely available.
  A Newly available feature is used only as progressive enhancement that degrades harmlessly, with no fallback code or polyfill.
  The targets are Safari on iOS (the installed app), Chrome and Edge, and Firefox in a tab.
  In use: the slash menu's `popover="manual"` (Newly available); without it the menu is clipped by the Note's dialog and its rows still work.
  Also the empty alt text on the Body hint's `content` (Newly available); without it the hint is not drawn and the textbox's `aria-placeholder` still says it.
  Also the search field's `::-webkit-search-cancel-button` (Chromium and WebKit, no Baseline), restyled in the magnifier's ink; a browser that ignores the rule draws its own ×, and Firefox draws none.
  One recorded exception below Newly available: `reading-flow: flex-visual` on the sinking checklist (Limited, Chrome and Edge; ADR 0013), one line with no fallback; elsewhere Tab and screen readers walk the authored order.
- **Files stay under 500 lines.**
- **Vendored and generated files are never edited:** `src/contract/index.ts` (refreshed by `pnpm contract:pull`, which copies it from the `ni-dip-be` repository checked out next to this one), `src/routeTree.gen.ts`.
