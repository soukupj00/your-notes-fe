# Testing strategy

Why the tests are shaped the way they are.
What runs where, the commands and the traps are in [Testing for developers](../developers/testing.md); the stack is [ADR 0003](../adr/0003-testing-stack-vitest-and-playwright.md).

## Strict where there is a contract, pragmatic where there is a look

Red, green, refactor, applied per layer rather than everywhere alike:

- **Test first** for pure logic, the Local Store, the data hooks and component behaviour, where there is a contract to hold, such as "deleting shows an undo toast".
  For a user flow, the Playwright test is written before the feature.
- **Build, then test** for purely visual work, such as masonry spacing, shadows and colours.
  The tests added afterwards lock behaviour and accessibility (roles, labels, keyboard), never pixels.
- Every extension, data hook and user flow lands with its tests in the same change, and CI runs the whole suite.

## Two runners, split by what they can see

Vitest under jsdom is fast, but jsdom has no layout: it measures every element as 0x0.
So anything geometric, such as the Tour's spotlight, the masonry wall or a Card's clipped body, needs a real browser, and Playwright runs those at a desktop and a phone width.
The service worker and starting offline need the production build, so they have a Playwright run of their own.
Vitest sees only `src/` and Playwright only `e2e/`, so neither runner picks up the other's files.

## One contract, two implementations

The Local Store is specified by one behaviour suite that runs against both implementations, Dexie and memory.
What the suite checks is what a Local Store is, so a new implementation proves itself by passing it ([The Local Store](../developers/local-store.md#the-two-implementations)).

## Sync without the server

The sync engine is tested here against a fake server built from the wire contract the server owns.
That makes the hard paths deterministic: a conflict and its Conflicted Copy, a resync after a too-old cursor, the Offline Mutation Queue draining, adopting and erasing.
The contract doubles as the drift alarm: a server change that breaks the app fails validation in tests before it fails in use.
The server tests itself in its own repository.

## What is deliberately not automated

- **How it looks.** The design is specified by measurements in `DESIGN.md` and checked by eye at both widths and in both themes; pixel tests were judged brittle for what they catch.
- **Installing the app** on real phones, which an emulator does not reproduce faithfully.
- **Two real Devices syncing through a real server.** A pipeline across both repositories would cost more than it catches, so it is a manual check and part of user testing.
