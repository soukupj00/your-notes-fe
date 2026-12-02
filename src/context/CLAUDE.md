# CLAUDE.md - `src/context` (React providers)

App-wide providers.

## Where each one sits

`App.tsx` composes, outermost first: `LocalStoreProvider` (in `src/data`), `ThemeProvider`, the error boundary, `PreferencesProvider`, `AppMotionProvider`, `PwaInstallProvider`, `TooltipProvider`, `ViewModeProvider`, `AccountProvider`, then the router.
`routes/__root.tsx` adds `TourProvider` around `SyncProvider` around the nav shell, because both need the router:

- The Tour reads the location, marks the whole body inert and portals past the app, so it sits above the shell.
  The Welcome, beside the shell, is a native modal `<dialog>` at launch, so the top layer makes the rest inert.
- Sync shows toasts that link into the app, so it sits inside the router.

`/share/$token` gets neither (root `CLAUDE.md`, Routing).

Search text and the open Note are not here: they live in the URL (root `CLAUDE.md`, Data layer).

Which hooks throw outside their provider is deliberate.
`useLocalStore`, `usePreferences`, `useViewMode` and `useTour` throw, because a caller without them would silently do nothing.
`useAccount`, `useSync`, `useTourActive`, `usePwaInstall` and `useTheme` answer a neutral default ("no server", "not syncing", "no Tour", "cannot install", `system`), because their callers are components that tests mount alone.

## `AccountProvider.tsx`

Whether this Device is signed in to a Self-hosted Server ([ADR 0018](../../docs/adr/0018-the-server-serves-the-pwa.md)).

- It asks `AccountService.session()` once at startup.
  The session is an `HttpOnly` cookie, so there is nothing to read locally, and the server that served the app is the server, so there is no URL to configure.
- `status` is `checking`, `unavailable` (nothing answered: a static host, offline, no service), `signed-out` or `signed-in`.
  No screen but the Settings home waits on it: sync is opt-in, so every other screen renders the same whatever it hears.
  The home marks itself `data-settled` once the server has answered, because its top card depends on the answer and moves every row, and the Tour waits for that mark (root `CLAUDE.md`, Onboarding).
- `setupNeeded` says whether the server still has no Owner, so the home offers the setup guide rather than a Sign in that cannot succeed.
  It is asked once a Device is heard to be signed out, and while it is `true` again whenever the page becomes visible, because the Owner is usually created in another tab.
  A failed question reads as `false`: the session check answered, so Sign in is the useful offer.
  A signed-in Device proves an Owner, so it is `false` there without asking; `useServerState` folds it and `status` into the one state the home shows.
- Its readers are the Settings home (its top card and data row) and the Account and data pages, the Account, Devices, Members and Shares sections, the topbar's title for the data page (`useTopbar`), `/pair`, the Share and Pairing Link buttons, sign-out, and `SyncProvider`.
- `setSession` takes what a sign-in, pairing or sign-out just answered, so no second request is needed.
- When nothing answered, it asks again on `online` and when the page becomes visible, so the app starts syncing without a restart.
  A signed-in Device is not re-asked; if the server forgets its Session, `SyncProvider` sets it signed out.
- `main.tsx` builds one HAL client and hands it in as both `service` and `remote`.

## `SyncProvider.tsx`

Runs Sync while this Device is signed in ([04-sync.md](../../docs/architecture/04-sync.md)).
What happens in a run is `src/sync/engine.ts`; when a run happens is `src/sync/loop.ts`.
Both are plain TypeScript, tested against `src/test/fakeServer.ts`.

- On a session it first **adopts** (a new Account owes the whole library), then starts the loop; on sign-out or a change of Account it stops it.
- A `401` from a run (the Device was removed elsewhere) stops the loop and signs the Device out with one toast.
  Nothing is erased: owed rows wait for the next sign-in.
- **Attachment bytes** move at the end of each run (`src/sync/attachments.ts`): thumbnails up first, then blobs, every missing thumbnail down.
  Full bytes come down on a tap (`download(id)`), or after every run while the `keepEverything` Preference is on.
  A blob the server refuses for its size is one toast and is never retried.
- It exposes `{ active, status, lastSyncedAt, pending, syncNow, owes, stop, download }`.
  `pending` is the store's live count of what the server is owed, so it is right signed out too.
  `owes()` asks the store the same question at one moment, for a step that must not act on a count a frame old.
  `stop()` waits for a run in flight, which is what makes erasing safe.
- Sign-out (`components/account/SignOutButton.tsx`) is refused while `pending > 0`, offering Sync now and a Backup.
  Otherwise it asks `owes()` once more, then ends the Session, stops the loop and erases the store (`useEraseDevice`).

```mermaid
sequenceDiagram
  participant L as loop.ts
  participant E as engine.ts
  participant S as LocalStore
  participant R as Remote
  L->>E: run (at start, after a local edit, on online, on becoming visible, on a slow poll)
  E->>S: read the owed rows
  E->>R: push them
  R-->>E: outcomes (accepted, or the server's row on a conflict)
  E->>S: apply outcomes, a lost edit becomes a Conflicted Copy
  E->>R: pull the change feed from the stored cursor
  R-->>E: pages of rows and Tombstones
  E->>S: applyPage, then store the new cursor
  E->>R: Attachment bytes up and thumbnails down
```

## `PreferencesProvider.tsx`

User Preferences, one Zod-validated blob in `localStorage` ([ADR 0020](../../docs/adr/0020-the-local-store-seam.md)).

- `localStorage`, not the Local Store: Preferences are a Device fact that does not sync, and a synchronous read means the first render already has the user's density and motion choice.
- `preferencesSchema` owns the shape and every default, so a new Preference is a code-only change; the blob is versioned on its own.
- **Anything unreadable yields defaults**, and a failed read leaves the bad blob on disk, so a read can never destroy data.
- `setPreference(key, value)` reads, modifies and writes against `localStorage` itself, not React state.
- A `storage` event from another tab is the only other way `preferences` changes.

## `TourProvider.tsx`

The Settings Tour's lifecycle ([ADR 0024](../../docs/adr/0024-a-welcome-at-launch-the-tour-in-settings.md)); everything it decides is in [`src/lib/tour/`](../lib/tour/) and tested there.
The rules of the Tour are in the root `CLAUDE.md`, Onboarding.

- An effect offers the Tour once, on the first visit to Settings, when `onboardingSeenAt` is unset; `start` waits for the Settings page to paint.
- The Tour never navigates, so any change of location ends it.
- `driver.js` only measures a rect, cuts a hole and places a box; everything read or pressed is `components/tour/TourPopover.tsx`, portalled into it.
  Driver measures that box once, so the provider waits for the popover to render the step and for the fonts before handing it over.
- A step stays busy until driver has drawn its box (`onPopoverRender`), after the fade, because the box is hidden meanwhile and focus is on `body`.
  Driver then focuses the box's first button, Skip, so `onPopoverRender` puts focus back on the button the step change was pressed from (Next when Back is gone on step 1); a second Enter must never end the Tour.

## `themeProvider.tsx`

A custom theme provider (not `next-themes`).

- The theme is `dark`, `light` or `system`, persisted under its own `localStorage` key; the default is dark.
  Blocked storage or an unknown stored value reads as the default: the provider sits outside the error boundary, so a throw here would leave a blank page.
- A `storage` event for that key re-reads it, as for Preferences, so the installed app and a browser tab of the same origin show the same theme.
- `public/theme-boot.js`, a blocking classic script in `index.html`'s head, sets the same class and the `color-scheme` meta before the first paint, so a dark theme never flashes the day canvas while the app loads.
  It restates the storage key, the default and the validation; `themeBoot.test.tsx` runs it beside the provider for every stored value.
  The meta is not kept up to date after that: once the stylesheet loads, each theme block's `color-scheme` rules.
- `resolvedTheme` is what is on screen, `system` resolved against the OS and followed live; the header toggle and the toasts read it, because under `system` the stored choice does not say which scheme it is showing.
- The header toggle flips what is on screen and stores `light` or `dark`, unless that is the OS's own scheme (`systemTheme`): then it stores `system`, so an OS day and night schedule keeps working after a press.
  Settings is where a scheme is pinned to match the OS.
- On change it toggles the `light` or `dark` class on `<html>`, then writes the resolved `--background` into `<meta name="theme-color">`, which colours Android's status bar and a browser tab's toolbar.
  It is written from JS because the app's theme is an explicit choice that may disagree with the OS, which is all a media-query `<meta>` can follow.
  It is always the app's frame, never a Note's tint: a tint would have to be unset on every path out of the editor.
- The colour values are the OKLCH tokens in `src/styles/globals.css`.
- Each theme block there also sets `color-scheme`, so what the browser draws itself (checkboxes, picker glyphs, scrollbars) follows the class; no control sets its own.
  The one exception is the Drawing, whose canvas area stays `light` because Excalidraw always draws its light theme.

## The small ones

- `viewModeProvider.tsx`: the Feed's layout, Masonry or Stack, kept under its own `localStorage` key.
- `motionProvider.tsx`: makes the reduced-motion Preference authoritative for the Motion library and lazy-loads its features.
  Presence animations still need an explicit zero duration, because Motion keeps opacity.
- `PwaInstallProvider.tsx`: captures Chromium's one-shot install prompt so Settings can offer Install later; `canInstall` is false where the browser has no such prompt or the app is already installed.
  Without a prompt and not installed, `manualInstall` names whose menu steps Settings shows (iOS, Safari on a Mac, Firefox on Android, or `other` for a generic line).
