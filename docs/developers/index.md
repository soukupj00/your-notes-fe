# For developers

YourNotes is a React single-page app that installs as a PWA and keeps everything in the browser's IndexedDB.
It is complete without a server; [the server](https://soukupj00.github.io/your-notes-be/developers/) lives in its own repository and adds sync.
The words used here, such as Note, Tag, Attachment, Local Store and Remote, are defined in [`CONTEXT.md`](https://github.com/soukupj00/your-notes-fe/blob/main/CONTEXT.md).

## Develop

Needs Node 24 and pnpm through corepack (`corepack enable`).

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # Vitest
pnpm test:e2e     # Playwright; Testing covers the first run
pnpm check        # Biome: lint and format
pnpm lint         # ESLint: the React Hooks and typed rules Biome cannot express
pnpm build        # type-check and build into dist/
pnpm docs:dev     # this site
```

For the Account and sync screens (Settings, `/pair`), run the server's `pnpm dev` alongside, from its repository checked out next to this one.
Vite forwards `/api` and `/health` to it on port 3000.
The Pairing Link the server prints points at port 3000, so open its `/pair#<code>` on port 5173 instead.
`pnpm contract:pull` copies the wire contract from that checkout, and expects it in a folder named `ni-dip-be` beside this one.

To try sync on a real phone, the server has to serve this app over `https`.
The server's guide [Try it on your phone](https://soukupj00.github.io/your-notes-be/developers/#try-it-on-your-phone) shows how, with `pnpm build` here and Tailscale.

## The repository

| Path | What is there |
|---|---|
| `src/main.tsx` | Builds the Local Store and the HTTP client, then renders the app |
| `src/App.tsx` | The composition root: every provider, around the router |
| `src/routes/` | File-based routes; thin, they pick a Feed scope and a title |
| `src/pages/`, `src/components/` | The views, the Card, the editor, the nav shell, Settings |
| `src/context/` | The app-wide providers: theme, Preferences, Account, sync, the Tour |
| `src/hooks/` | Shared hooks; `src/hooks/data/` is the only way components read and write Notes, Tags and Attachments |
| `src/data/` | The Local Store interface, its two implementations, and the HTTP client of the server |
| `src/models.ts` | The domain types: Note, Tag, NoteTag, Attachment |
| `src/sync/` | The sync engine and its loop, plain TypeScript |
| `src/lib/` | Logic with no hooks and no components of its own: search, backup, colours, reminders, the Tour's rules |
| `src/styles/` | `globals.css`, the design tokens and the Tailwind configuration |
| `src/test/` | Shared test helpers: the test store, routing, viewport, the fake server |
| `src/contract/` | The wire contract, copied from the server by `pnpm contract:pull`; never edited here |
| `public/locales/` | The translations, one folder per language |
| `e2e/` | Playwright tests |

Dependencies point downward only, from routes through views and components to the data hooks and the Local Store.
State has three homes, chosen by how long it lives: the URL, the Local Store, and React state for the ephemeral.
[Architecture](../architecture/01-architecture.md#frontend-layering) has the layering diagram and the reasons.

## Features map

Where each feature lives, and the decision behind it.
Paths are under `src/`.

| Feature | Where | Decision |
|---|---|---|
| Opening a Note: the Draft, the Intent, the `note` URL param | `lib/draft.ts`, `lib/intent.ts`, `hooks/useOpenNote.ts`, `components/notes/NoteEditorDialog.tsx` | [0014](../adr/0014-the-open-note-lives-in-the-url.md) |
| The Feed: search, Sort and the held Rank | `hooks/data/useNoteFeed.ts`, `lib/note-search.ts`, `lib/note-search-params.ts`, `lib/feed-rank.ts`, `components/notes/SortMenu.tsx` | [0012](../adr/0012-feed-rank-is-held-membership-is-live.md), [0025](../adr/0025-the-closed-note-takes-its-sorted-place.md) |
| The pinned shelf | `hooks/data/useNoteFeed.ts` (`floatPinned`), `components/cards/CardPin.tsx` | [0009](../adr/0009-note-lifecycle-model.md) |
| Masonry and Stack layouts | `components/notes/NoteFeed.tsx`, `lib/note-feed-layout.ts`, `hooks/useNoteFeedLayout.ts`, `context/viewModeProvider.tsx` | - |
| Quick-capture Starts | `components/notes/quickCaptureActions.ts`, `QuickCaptureBar.tsx`, `DesktopCaptureBar.tsx`, `useStartPicker.tsx` | - |
| Labels and their order | `pages/labels.tsx`, `components/tags/`, `lib/label-order.ts`, `components/ui/SortableList.tsx` | [0027](../adr/0027-label-order-is-a-synced-fractional-position.md) |
| Reminders and Hand-off | `lib/reminder.ts`, `lib/reminder-ics.ts`, `lib/hand-off.ts`, `components/reminders/`, `components/notes/useNoteReminder.ts` | [0021](../adr/0021-reminders-are-handed-off-to-the-calendar.md) |
| Onboarding: the Welcome and the Tour | `lib/tour/` (free of React and driver.js), `context/TourProvider.tsx`, `components/tour/` | [0024](../adr/0024-a-welcome-at-launch-the-tour-in-settings.md) |
| Backup and Import | `lib/backup.ts`, `lib/export-backup.ts`, `hooks/data/useBackup.ts`, `components/settings/BackupSection.tsx` | [0019](../adr/0019-import-replaces-restore.md) |
| Keyboard shortcuts | `lib/shortcuts.ts`, `lib/key-combo.ts`, `lib/app-shortcut.ts`, `hooks/useKeyboardAffordances.ts`, `components/editor/extensions/Shortcuts/` | [0026](../adr/0026-shortcuts-are-one-preference-matched-by-one-key-name.md), [0028](../adr/0028-a-hardware-key-earns-keyboard-affordances.md) |
| Preferences | `context/PreferencesProvider.tsx`, `components/DocumentPreferences.tsx`, `pages/settings/` | - |
| Accounts, Pairing and Share Links | `context/AccountProvider.tsx`, `data/http/`, `components/account/`, `pages/pair.tsx`, `pages/share.tsx`, `components/share/` | [0018](../adr/0018-the-server-serves-the-pwa.md) |
| Sync | `sync/`, `context/SyncProvider.tsx`, `data/Remote.ts` | [0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md) |
| PWA shell: update, install, Content Security Policy | `lib/registerServiceWorker.ts`, `lib/appUpdate.ts`, `components/pwa/`, `context/PwaInstallProvider.tsx`, `vite.config.ts` | - |
| Test helpers | `test/` ([Testing](./testing.md)) | [0003](../adr/0003-testing-stack-vitest-and-playwright.md) |

## Guides

- [The Local Store](./local-store.md): the seam all persistence goes through, and bringing your own.
- [Sync](./sync.md): Revisions, the Offline Mutation Queue, Conflicted Copies, and the Remote seam.
- [The editor](./editor.md): TipTap extensions, the toolbar, and adding an Attachment kind.
- [Languages](./i18n.md): the translation bundles and adding a language.
- [Design](./design.md): the visual rules any UI change keeps.
- [Testing](./testing.md): what is tested where, and what stays manual.

The reference chapters go deeper: [architecture](../architecture/01-architecture.md), [database](../architecture/03-database.md), [sync](../architecture/04-sync.md), [the server](../architecture/05-server.md), [technology](../architecture/06-technology.md) and [testing](../architecture/08-testing.md).
Every decision and its reasons is in the [decision records](../adr/).

## Conventions

- pnpm only, never npm or yarn.
- Interfaces and closure factories, never classes ([ADR 0022](../adr/0022-interfaces-and-closures-not-classes.md)).
- Ids come only from `mintId`, and every row is born through a factory in `src/lib/rows.ts`.
- Colours are stored as palette tokens, never raw values, so the theme and the colour-blind palette can re-value them.
- Every new string ships in English and Czech.
- A source file aims to stay under 500 lines; vendored shadcn code (most of `src/components/ui/`) is exempt, and a few files, such as `globals.css`, are past it.
- Generated and copied files (`src/routeTree.gen.ts`, `src/contract/index.ts`) are never edited.
- Tests land with the change; [Testing](./testing.md) says which kind.

## Release

The server's image is built from this repository's image, so this repository is released first.

1. Bump `version` in `package.json` and merge to `main`; CI publishes the image as `latest`.
2. Tag that commit `v0.x.y` and push the tag; CI builds, smoke-tests and publishes the image under that tag.
3. Release the server, as [its release steps](https://soukupj00.github.io/your-notes-be/developers/#release) describe.
   A server tag builds on this repository's image of the same tag, so tag it only after step 2's pipeline has published that image.

This site is built and published to GitHub Pages on every push to `main`.
