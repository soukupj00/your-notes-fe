# Database and schema

All persistence is IndexedDB, accessed through **Dexie** (`src/data/dexie/db.ts`); domain models live in `src/models.ts`.
The app reaches it only through the `LocalStore` interface ([ADR 0020](../adr/0020-the-local-store-seam.md)): Dexie is the default implementation, an in-memory one ships beside it, and one contract test suite runs against both.
IndexedDB was chosen over alternatives for real Blob storage, transactions, indexes, and the storage quota a notes app with media needs ([ADR 0001](../adr/0001-local-first-storage-with-dexie.md)); attachment bytes are stored as native `Blob`s, not base64 ([ADR 0007](../adr/0007-blob-over-base64-for-attachment-payloads.md)).

Preferences are not in the database: they live in `localStorage`, because they belong to the Device.
The `settings` table holds bookkeeping only, exposed as the Local Store's `meta` (the sync cursor and the attached Account).

## Entity model

```mermaid
erDiagram
    NOTE ||--o{ NOTE_TAG : "labelled by"
    TAG ||--o{ NOTE_TAG : "labels"
    NOTE ||--o{ ATTACHMENT : "owns (cascade delete)"
    NOTE {
        string id "uuid"
        string header "optional"
        string body "rich-text HTML; references attachments by id"
        string state "active | archived | trashed (indexed)"
        string pinnedAt "ISO; presence = pinned, value orders pins"
        string color "palette token, never a raw value"
        string trashedAt "ISO; drives the 30-day purge sweep"
        string remindAt "local wall clock YYYY-MM-DDTHH:mm; a Reminder"
        string repeat "daily | weekly | monthly | yearly; absent = once"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    TAG {
        string id "uuid"
        string name
        string color "palette token"
        string position "label order key, base-62; absent = A to Z (ADR 0027)"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    NOTE_TAG {
        string noteId "PK part, FK"
        string tagId "PK part, FK"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    ATTACHMENT {
        string id "uuid"
        string noteId "FK, exactly one owner"
        string kind "image | audio | video | file | excalidraw"
        string mime
        Blob blob "authoritative bytes, write-once by id"
        Blob thumbnail "image or video Preview (WebP <=512px)"
        string thumbnailId "the Preview's own blob id on the server"
        string preview "excalidraw SVG snapshot"
        string name "original filename"
        number size
        number width_height_duration "kind-dependent metadata"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    SETTING {
        string key "PK"
        any value "e.g. the sync cursor"
    }
```

Conventions: every id is a UUID minted by `mintId` (`src/lib/rows.ts`); every timestamp is an ISO string, except a Reminder's `remindAt`, a local wall-clock string ([ADR 0021](../adr/0021-reminders-are-handed-off-to-the-calendar.md)).
Synced rows also carry store-private sync state (below), and a `tombstones` store records Purges the server is owed.

Rules the schema keeps:

- **The Body is the aggregate's spine.**
  Attachments and Checklists live inside the HTML Body as references (`data-attachment-id`), not beside it as sibling collections.
  The `attachments` table owns the bytes; the Body decides which are shown and where.
  This is also what shapes the sync conflict model ([Sync](./04-sync.md)).
- **One `attachments` table** with a `kind` discriminator serves every kind of media, so storage, actions and the sweep are shared.
- **`NoteTag` is a real join table** (composite primary key `[noteId+tagId]`), because a Tag lives independently of any Note.
  The link is its own synced row, so labelling never conflicts with writing.
- **Orphans are swept, not chased.**
  Removing an attachment reference does not delete the bytes at once, since an undo in the editor may bring it back; a sweep when the editor closes and when the app starts reclaims unreferenced rows.
  A Purge uses the same sweep.

One denormalization exists: `Note.tags?: Tag[]` is an optional preloaded override consumed by `NoteCard`, which falls back to the live `useTagsForNote` read when it is absent.
The join table remains the source of truth.

## Schema versions

Dexie strings declare *indexes*, not columns - non-indexed fields are free, which shapes when a version bump is needed at all.

| Version | Change | Migration |
|---|---|---|
| v1 | `notes`, per-type `images`/`audios`/`files`, `tags`, `noteTags` | - |
| v2 | Fold the never-populated per-type media tables into one `attachments` (`id, noteId, kind`) | None needed (stores were never written) |
| v3 | Note lifecycle ([ADR 0009](../adr/0009-note-lifecycle-model.md)): index `state`, `pinnedAt`, `trashedAt`; retire the dead `checklist` field | **`.upgrade()` required**: `state` is indexed and IndexedDB omits rows whose indexed property is `undefined` - without stamping `state: 'active'` on existing rows, every pre-v3 note would silently vanish from `where('state')` queries |
| v4 | `settings` key-value store | None |
| v5 | Sync metadata: an indexed dirty marker on `notes`, `tags`, `noteTags`; the `tombstones` store | None: an absent `rev` correctly means "never pushed" |

The v3 lesson is the rule for every schema change: [Changing the Dexie schema](../developers/local-store.md#changing-the-dexie-schema).

When one tab upgrades the database, every other tab reloads onto the newer code (`versionchange` in `src/data/dexie/db.ts`, through the service worker in `lib/appUpdate.ts`), so old code never writes rows in the old shape.

## Sync metadata (v5)

Shape fixed by [ADR 0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md); the rules are in [`src/data/CLAUDE.md`](https://github.com/soukupj00/your-notes-fe/blob/main/src/data/CLAUDE.md).

- **`rev` + an indexed dirty marker** on `notes`, `tags`, `noteTags`. `rev` is the server Revision the row last agreed with; absent means never pushed - which is exactly what a pre-sync database is, so no backfill was needed.
  Both are store-private: no read returns them, so no caller can carry a stale Revision into a write; the one exception is `notes.owed(id)`, whether one Note is owed ([ADR 0029](../adr/0029-the-editor-shows-the-open-notes-sync-state.md)).
- **The Offline Mutation Queue is a query, not a table**: the rows with the dirty marker. There is deliberately no queue store - it would be a second source of truth a crash could leave disagreeing with the rows themselves.
- **A `tombstones` store**, written only by a Purge of a row the server has seen (one with a `rev`); a row never pushed leaves nothing to tell.
  Purging a Note or Tag writes one Tombstone, and the server drops its links with it; trashing is a `state` update and syncs as an ordinary edit.
- **Attachments carry no `rev`.** Metadata rides on the owning Note's Revision; bytes are write-once by id, so their only sync state is which blobs the server holds and whether the bytes are present locally (previews sync eagerly, full bytes on demand).
  The one rewriter, the Excalidraw save, mints a new attachment id and repoints the Body.
- **Cursor and account identity live in `meta`**: the opaque cursor URL, the account Sequence at the last pull, the last sync time, and the attached Account id (what makes erase-on-sign-out enforceable).

## Testing the layer

Data-layer tests run in Vitest against `fake-indexeddb`.
Each migration has its own test on a throwaway database (`lifecycle.migration.test.ts`, `sync.migration.test.ts` in `src/data/dexie/`), because the `NotesDB` constructor takes a database name.
A Blob round trip runs in the `node` environment, since jsdom reads a stored Blob back as a plain object.
