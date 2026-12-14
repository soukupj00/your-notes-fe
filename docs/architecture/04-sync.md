# Sync

The sync model: what is synced, what wins a conflict, how a Device hears about a change and how it catches up.
How the engine runs one sync, the Offline Mutation Queue, accounts and the Remote seam are in [Sync for developers](../developers/sync.md).
The conflict model is [ADR 0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md), and the deployment and auth frame is [ADR 0018](../adr/0018-the-server-serves-the-pwa.md).
Glossary terms (Revision, Conflicted Copy, Tombstone, Live Update, Catch-up) are defined in [`CONTEXT.md`](https://github.com/soukupj00/your-notes-fe/blob/main/CONTEXT.md).

## The problem

Two Devices can edit the same Note while one is offline.
The Body is the thing actually fought over: it is one HTML string, and every richer element (attachments, checklists) lives inside it.
So any strategy that merges `header`, `color` and `state` field by field has not touched the real conflict.

## The model: note-level last-writer-wins, losers kept

**The server holds a Revision per synced thing.
A push carrying a stale Revision loses; the server's version becomes the Note, and the Device's version is kept beside it as an ordinary Note, a Conflicted Copy.**

Sync never discards anything a user wrote.
Resolving a conflict is a person reading two Notes and deleting one, never something the app does silently.
A Conflicted Copy is surfaced, not hidden: it gets a "Conflicts" Tag and a header naming its origin Device and date, so the existing label view is where a person reviews them.

### Revision boundaries

| Synced thing | Own Revision? | Why |
|---|---|---|
| Note (with its Attachments' metadata) | Yes | The aggregate; an Attachment belongs to exactly one Note and has no life of its own |
| Tag | Yes | A Tag exists independently of any Note |
| NoteTag link | Yes | Typing into a Note on the laptop while labelling it on the phone must not produce a Conflicted Copy: labelling never conflicts with writing |
| Attachment bytes | No | Write-once by id (saving a Drawing again mints a new id), so moving them is an idempotent `PUT` with no conflict rule possible |

### Deletions: Tombstones

Trashing is a `state` change ([ADR 0009](../adr/0009-note-lifecycle-model.md)) and syncs as an ordinary edit, undo window included.
A Tombstone is written only by a Purge, so real deletions are rare and mostly made by the trash sweep.
A Tombstone carries the Revision the Device last agreed with, so a stale purge answers `conflict` and never discards a newer edit.

The server keeps Tombstones for a set number of days, 90 by default (`TOMBSTONE_DAYS` in the server's configuration).
A cursor older than that window, or newer than the server's Sequence after the server was restored from a backup, answers `410`.
The Device then resyncs from the start: it drops its clean rows and keeps the ones it still owes.

### A conflict, step by step

The push answer carries the server's row, so the Device makes the Conflicted Copy during the push; no pull is needed for it.

```mermaid
sequenceDiagram
    participant A as Device A
    participant S as Server
    participant B as Device B (was offline)
    A->>S: push Note X at rev 4
    S-->>A: accepted, X is now rev 5
    Note over B: edited X at rev 4 while offline
    B->>S: push Note X at rev 4
    S-->>B: conflict, with the server's X at rev 5
    Note over B: keeps its own version as a new Note,<br/>the Conflicted Copy, then takes the server's X
    B->>S: next push: the Conflicted Copy (new id, no rev)
    S-->>B: accepted at rev 1
```

- The sync engine (`src/sync/engine.ts`, `resolve`) owns conflict handling; components never do.
  The Conflicted Copy is written through the Local Store like any Note, its Attachments cloned under new ids so every blob keeps one owner.
- A Tag has no Conflicted Copy: the server's Tag wins, because two Tags of the same name would help nobody.
- A stale purge loses the same way: the Device takes the newer Note back instead of deleting it.
- The other way round, this Device edited a Note another Device purged: the edit is kept as a Conflicted Copy, whether the push answers `gone` or the Tombstone arrives in a pull.

## Live Update and Catch-up

Every Device catches up when it starts and whenever it has missed something; a Device that is open also gets Live Updates.

- **Live Update** is a Server-Sent Events stream of hints.
  Whenever a push is accepted, the server sends the Account's new Sequence as the event `id`, with no payload.
  The Device answers a hint past its last pull with the same pull it would poll with, and the browser's own `Last-Event-ID` makes a reconnect resume where it left off.
- A hint is one of several triggers ([the full list](../developers/sync.md#one-run)), and the poll every five minutes always runs, so a stream that stays down costs at most five minutes; a Remote without a hint stream is simply polled.
- The Background Sync API is not used: Safari has none, so the owed rows retried at the next trigger are the guarantee everywhere.
  Web Push is rejected, because it needs a third-party relay.

## The cursor

The change feed is a HAL collection, and the Device never builds a URL into it.

- The cursor is the opaque `_links.next` URL the server handed out; the Device stores it and follows it page by page.
- Once caught up there is no `next`, so the Device keeps `_links.resume`, which points at the Account's current Sequence.
- The Sequence is per Account and distinct from the per-row Revisions; it is what both the cursor and the hint's event `id` carry.
- Pages carry a strong `ETag` over their body, and the server answers `304` when nothing changed, so revalidation is cheap.
  A page is not immutable, though: a row edited again moves to a later Sequence.
