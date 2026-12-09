# 0029 - The editor shows the open Note's own sync state

- Status: Accepted
- Date: 2026-12-09

## Context

The editor's header showed only that the Draft had been written on this Device, with the sync arrows as its glyph.
People read those arrows as a sync button that did nothing, and they still could not tell whether the Note they were writing had reached the server.
The earlier rule kept the two apart on purpose: "Saved" meant saved locally, and sync state lived only in Settings, as one count of what was owed.
That count is about the whole Device, so it cannot answer "is this Note synced", and whether one row is owed was store-private.

## Decision

**The editor's header shows the open Note's own sync state, worded so that saved on this Device stays a separate claim.**

| State | Shown | Tooltip |
|---|---|---|
| Nothing saved since the Note opened | nothing | - |
| No sync on this Device | "Saved", which fades | Saved on this device |
| Sync on, this Note still owed | cloud with an upload arrow | Saved on this device, syncing |
| Sync on, this Note owed nothing | cloud with a check | Saved and synced |
| Sync on, the server not answering | cloud crossed out | Saved on this device, will sync later |

- The store answers `notes.owed(id)`, live: the Note's row, one of its label links or its Attachments' bytes is still owed.
  An Attachment the server refused as too large does not keep its Note owed, because nothing will ever retry it.
- Sync state stays store-private except for that answer: a Revision and the raw dirty marker never leave the store.
- The header only observes: an open Note still never reloads its content from the store.
- After each save the editor opens a fresh read of whether the Note is owed and trusts only its answers, so an answer from before the save can never show "synced".
- It is a status, not a button: syncing by hand stays in Settings.
- Without sync it is a word rather than a tick, because a bare tick beside the close X read as "confirm", as if the X would discard.

## Considered options

- **Derive it from the Device's count of what is owed.**
  Rejected: any other owed Note would hold this one at "syncing", and Attachment bytes are not in that count, so "synced" could arrive before a picture had.
- **Word the states for the whole Device** ("All changes synced").
  Rejected: the question people ask in the editor is about the Note in front of them.

## Consequences

- `LocalStore` has one more live read, which every implementation answers and the shared contract checks.
- The Session is not kept on the Device, so an app opened while the server is unreachable is not syncing yet and shows "Saved"; the crossed-out cloud appears only when the server stops answering after sign-in.
