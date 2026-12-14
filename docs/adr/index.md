# Decisions

Each record says what was decided, why, and what it costs.
A record that amends an earlier one says so at the top, and an amended record says so in its Status line.
A dated amendment is a section at the end of the record; the decision text above it is left as it was.
Decisions about the server itself are on [the server's site](https://soukupj00.github.io/your-notes-be/adr/).

| Record | Decision |
|---|---|
| [0001](./0001-local-first-storage-with-dexie.md) | Local-first storage with Dexie and IndexedDB (amended by [0020](./0020-the-local-store-seam.md)) |
| [0002](./0002-separate-frontend-backend-repositories.md) | Separate frontend and backend repositories |
| [0003](./0003-testing-stack-vitest-and-playwright.md) | Testing stack: Vitest and Playwright |
| [0004](./0004-canonical-editor-toolbar-pattern.md) | Editor toolbar buttons belong to their extensions, icons come from a registry |
| [0005](./0005-biome-replaces-eslint-prettier.md) | Biome replaces ESLint and Prettier (amended 2026-12-08) |
| [0006](./0006-ci-cd-and-container-image-distribution.md) | CI/CD and container-image distribution (amended 2026-12-08) |
| [0007](./0007-blob-over-base64-for-attachment-payloads.md) | Blob over base64 for attachment payloads |
| [0008](./0008-tanstack-router-over-react-router.md) | TanStack Router over React Router |
| [0009](./0009-note-lifecycle-model.md) | Note lifecycle model: state, pin, colour, trash |
| [0010](./0010-shadcn-sidebar-as-nav-shell.md) | The shadcn `Sidebar` as the nav shell (amended 2026-10-21, 2026-11-24 and 2026-11-28) |
| [0011](./0011-toolbar-items-and-families.md) | Toolbar Items and Families over a flat button list (amended 2026-10-22 and 2026-12-01) |
| [0012](./0012-feed-rank-is-held-membership-is-live.md) | Feed rank is held, membership is live (amended by [0025](./0025-the-closed-note-takes-its-sorted-place.md)) |
| [0013](./0013-checklist-sinking-is-presentation-not-storage.md) | Checklist sinking is presentation, not storage (amended 2026-12-02) |
| [0014](./0014-the-open-note-lives-in-the-url.md) | The open Note lives in the URL |
| [0015](./0015-the-tour-drives-the-app-on-disposable-props.md) | The Tour drives the app on disposable Props (superseded by [0023](./0023-the-tour-points-at-settings.md)) |
| [0016](./0016-width-decides-layout-pointer-decides-affordances.md) | Width decides layout, pointer decides affordances (amended by [0028](./0028-a-hardware-key-earns-keyboard-affordances.md), and 2026-11-28) |
| [0017](./0017-note-level-last-writer-wins-with-conflicted-copies.md) | Note-level last-writer-wins, with the loser kept as a Conflicted Copy (amended 2026-08-30) |
| [0018](./0018-the-server-serves-the-pwa.md) | The sync server serves the PWA, and that decides auth, pairing and TLS (amended 2026-12-08) |
| [0019](./0019-import-replaces-restore.md) | Import replaces Restore: one additive operation for every Source |
| [0020](./0020-the-local-store-seam.md) | The app reads and writes a Local Store interface, never Dexie (amends [0001](./0001-local-first-storage-with-dexie.md)) |
| [0021](./0021-reminders-are-handed-off-to-the-calendar.md) | Reminders are handed off to the calendar; the app never notifies |
| [0022](./0022-interfaces-and-closures-not-classes.md) | Interfaces and closure factories, never classes |
| [0023](./0023-the-tour-points-at-settings.md) | The Tour points at Settings and creates no Notes (superseded by [0024](./0024-a-welcome-at-launch-the-tour-in-settings.md)) |
| [0024](./0024-a-welcome-at-launch-the-tour-in-settings.md) | A Welcome at launch; the Tour waits for the first visit to Settings (supersedes [0023](./0023-the-tour-points-at-settings.md), amended 2026-10-25) |
| [0025](./0025-the-closed-note-takes-its-sorted-place.md) | The closed Note takes its sorted place (amends [0012](./0012-feed-rank-is-held-membership-is-live.md)) |
| [0026](./0026-shortcuts-are-one-preference-matched-by-one-key-name.md) | Shortcuts are one Preference, matched by one key name |
| [0027](./0027-label-order-is-a-synced-fractional-position.md) | Label order is a synced fractional position |
| [0028](./0028-a-hardware-key-earns-keyboard-affordances.md) | A hardware key earns keyboard affordances (amends [0016](./0016-width-decides-layout-pointer-decides-affordances.md)) |
| [0029](./0029-the-editor-shows-the-open-notes-sync-state.md) | The editor shows the open Note's own sync state |
