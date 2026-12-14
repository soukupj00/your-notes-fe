# The server

The server lives in its own repository, [your-notes-be](https://github.com/soukupj00/your-notes-be), with [its own site](https://soukupj00.github.io/your-notes-be/) for setup and its internals.
Its shape was decided here, because it constrains this repository's code: [ADR 0018](../adr/0018-the-server-serves-the-pwa.md), the sync server serves the PWA.
This page is what the app needs to know about it.

## One origin

The server serves the built app from its own origin, so there is no "enter your server address" screen: the app is always already at its server.
ADR 0018 gives the reasons: a LAN address is not a secure context, cross-origin cookies need `SameSite=None; Secure`, and signing out a lost phone needs server-side sessions.
What follows for the app:

- **Auth is an `HttpOnly`, `SameSite=Lax` session cookie**, one Session per Device.
  JavaScript never touches it; "am I signed in" is answered by asking the server once at startup.
  The cookie also rides on the hint stream's `EventSource`, which cannot send an `Authorization` header.
- **Two servers are two origins**, so two installs with two separate Local Stores, which is the isolation wanted.
- **TLS is Caddy's job**, in three documented modes: Tailscale (the recommended path: a trusted certificate with no domain), a domain of your own with a public certificate over HTTP-01, and Caddy's internal certificate authority for a network with no internet.
  The app never knows which; `http://localhost` stays first-class for a server on the same machine.
- **The compose stack runs two services**, the server and Caddy in front of it.
  Optional profiles add PostgreSQL in place of SQLite and an S3-compatible bucket for Attachment bytes.

## Accounts

- **The Owner is created by a Pairing Link** the server prints at its first start; whoever opens it becomes the Owner ([server ADR 0001](https://soukupj00.github.io/your-notes-be/adr/0001-the-owner-is-created-by-a-printed-pairing-link)).
  The same one-time links add a Device to an Account and carry an Invite for a new member.
- **Accounts are private silos**: no Note passes between Accounts; two people share the machine, not their Notes.
- **No email anywhere**, so no self-service password reset: the Owner resets a member's password from Settings, and the Owner's own is reset with one command against the container.
- **Sync is opt-in**: the app is complete with no Account at all.
  Signing in adopts the Device's Notes and signing out erases them ([Sync for developers](../developers/sync.md#accounts-and-the-local-store)).

## API style: REST with HAL

- Responses are `application/hal+json`, and the app follows links rather than building URLs; the sync cursor is such a link ([Sync](./04-sync.md#the-cursor)).
- The **wire contract is owned by the server** and copied here as one file, `src/contract/index.ts`, by `pnpm contract:pull`.
  Every response is parsed with its Zod schemas at the boundary, so a server change that breaks the app fails loudly.
- A push reports one outcome per row; Live Update is a Server-Sent Events stream of hints ([Sync](./04-sync.md#live-update-and-catch-up)).

## What this repository holds for the connection

- `AccountProvider`: the signed-in Session and the current Device, with no token to hold and no URL to configure.
- `SyncProvider`, which starts and stops the sync loop while an Account is signed in; network logic stays out of components.
- The HAL client (`src/data/http/`), which implements the `Remote` and the `AccountService`.
- Settings: sign-in on the Settings home; the Account page with sign-out, Pairing Links, the Devices list, Shared Notes, and Members and Invites for the Owner; the data page with sync status, storage and Backup.
- `/pair`, where a Pairing Link signs a Device in, and `/share/$token`, a Share Link's read-only page.
- The app's container image ([ADR 0006](../adr/0006-ci-cd-and-container-image-distribution.md)), which the server's image builds from to take the built app.

## Security posture

- **A Content Security Policy** is added to the app document by the build as a `<meta>`; the policy and its sources are in `vite.config.ts`.
  Its exceptions to this origin: inline styles for the Body's colour and font marks and KaTeX; `'wasm-unsafe-eval'` and `'unsafe-eval'` for pica and Excalidraw's font subsetter; `blob:` workers for fflate and pica; `blob:` and `data:` pictures and media for local files; `data:` fonts, which an exported Drawing embeds.
- **The Share Link page renders a stranger's Body.**
  DOMPurify parses it once and hands back nodes; each attachment is rebuilt from the Note's own list, and the nodes are mounted as they are (`src/components/share/sharedBody.ts`).
  The markup is never serialized and parsed again, because each such round trip is where mutation XSS gets past a sanitizer.
- **End-to-end encryption is out of scope.**
  The Devices' Local Stores and a Backup stay plaintext anyway, and with no email and no reset a forgotten password would lose everything.
  The setup guide says it plainly: the person who runs the server can read the database.
