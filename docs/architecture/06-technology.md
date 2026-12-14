# Technology and packages

Every technology in use, grouped by concern, with the reason it is there.
`package.json` has the versions.
One product constraint shapes the whole list: **no external network requests at runtime** (no font CDN, no analytics, no remote assets), and bundle weight is a cost the user feels when installing the app.

## Platform

| Technology | Role | Why |
|---|---|---|
| React | UI framework | Modern hooks and concurrent rendering |
| TypeScript (strict, `erasableSyntaxOnly`) | Language | Typed end to end, from Local Store rows to route params |
| Vite, `@vitejs/plugin-react` | Build and dev server | Fast reloads; host for the PWA, router and Tailwind plugins |
| Node 24 (`.nvmrc`), pnpm through corepack (`packageManager`) | Toolchain | One pinned package manager, deterministic installs |

## Routing and validation

| Technology | Role | Why |
|---|---|---|
| TanStack Router, `@tanstack/router-plugin` | File-based routing | **Typed search params**: the URL holds what the user is looking at, so validated params decided it ([ADR 0008](../adr/0008-tanstack-router-over-react-router.md)); `routeTree.gen.ts` is generated and committed |
| Zod | Runtime validation | URL params, the Preferences, Backup manifests (loosely, so unknown future fields survive a round trip) and every server response |

There is no client-state library: the Local Store's live reads, the URL and a few small contexts cover it ([Architecture](./01-architecture.md#the-state-model-three-homes-chosen-by-lifetime)).

## Data

| Technology | Role | Why |
|---|---|---|
| Dexie | IndexedDB wrapper, the default Local Store | Versioned schema with migrations, transactions and change observation ([ADR 0001](../adr/0001-local-first-storage-with-dexie.md)); imported only inside `src/data` |
| The store's own `Live<T>` and `useLive` (`src/data/live.ts`, `src/data/useLive.ts`) | Reactive reads | A read the UI watches is a tiny observable, so no Dexie hook leaks out of the Local Store ([ADR 0020](../adr/0020-the-local-store-seam.md)) |
| `crypto.randomUUID` (through `mintId`, `src/lib/rows.ts`) | Ids | Collision-free across Devices, which adopting Notes at first sign-in relies on |
| fractional-indexing | Label order | A Tag's position is a key between its neighbours, so a drag after the first writes only the moved Tag ([ADR 0027](../adr/0027-label-order-is-a-synced-fractional-position.md)) |
| fflate | Backup zip | Small and fast; the whole store out and in |

## Editor

| Technology | Role | Why |
|---|---|---|
| TipTap 3 (`@tiptap/*`) | Rich-text editor | ProseMirror-based, one extension per capability, matching the app's own button pattern ([ADR 0004](../adr/0004-canonical-editor-toolbar-pattern.md)) |
| `@tiptap/suggestion`, `@floating-ui/dom` | Slash menu | Detects the `/` trigger; places the menu next to the cursor |
| KaTeX (`@tiptap/extension-mathematics`) | Maths | Rendered locally, no CDN |
| `@excalidraw/excalidraw` | Drawings | Scenes stored as Attachments, edited in a dialog, shown on a Card as a stored SVG |
| DOMPurify | HTML sanitising | The Body is stored HTML, sanitised before it is rendered outside the editor |

## UI and design system

| Technology | Role | Why |
|---|---|---|
| Tailwind CSS 4, `@tailwindcss/vite` | Styling | Configured in CSS; the OKLCH tokens in `globals.css` are the one colour source |
| `@tailwindcss/typography`, tw-animate-css | Rich text and enter/exit animations | The Body's prose styles; the animation utilities the vendored shadcn components use |
| Radix UI primitives, vendored shadcn | Accessible components | Dialog, popover, tooltip, select, switch and toolbar with accessibility built in; vendored so they can be changed ([ADR 0010](../adr/0010-shadcn-sidebar-as-nav-shell.md)) |
| class-variance-authority, clsx, tailwind-merge | Class composition | The shadcn idiom; `cn` (`lib/utils.ts`) knows the app's own tokens |
| Motion | Animation | Every animation is gated on reduced motion |
| lucide-react | Icons | Imported directly in feature code; toolbar button configs name an icon by a string key into `src/components/icons/icons.ts` instead ([ADR 0004](../adr/0004-canonical-editor-toolbar-pattern.md)) |
| `@dnd-kit/*` | Drag and drop | Orders the toolbar, the labels and the quick-capture Starts through one `ui/SortableList.tsx`, by pointer, keyboard or a Move up and Move down menu ([ADR 0011](../adr/0011-toolbar-items-and-families.md)) |
| `@fontsource-variable/*` (Bricolage Grotesque, Work Sans) | Typefaces | Bundled, because a font CDN breaks the no-runtime-request rule |
| sonner | Toasts | Undo and conflict notices |
| fuse.js | Fuzzy search | Ranked in-memory search over the Feed; no index to maintain |
| w3c-keyname | Shortcuts | Names a key press the way ProseMirror does, so the recorder and every matcher agree (`lib/key-combo.ts`, [ADR 0026](../adr/0026-shortcuts-are-one-preference-matched-by-one-key-name.md)) |
| driver.js | Tour spotlight | The one library the Tour touches; its logic in `lib/tour/` imports neither it nor React ([ADR 0024](../adr/0024-a-welcome-at-launch-the-tour-in-settings.md)) |
| uqr | QR codes | Draws a Pairing Link as a QR code, locally |
| react-colorful, color, country-flag-icons | Small utilities | Colour picking, colour maths, language flags |

## PWA and languages

| Technology | Role | Why |
|---|---|---|
| vite-plugin-pwa (Workbox), workbox-window | Service worker, manifest, precache | `registerType: 'prompt'` for an update the user accepts |
| i18next, react-i18next, `i18next-http-backend`, `i18next-browser-languagedetector` | Languages | English and Czech, English as the fallback; the bundles are tested against each other |

## Testing and quality

| Technology | Role | Why |
|---|---|---|
| Vitest, Testing Library (`react`, `user-event`, `jest-dom`), jsdom | Unit, component and data tests | Behaviour and contracts, not pixels ([ADR 0003](../adr/0003-testing-stack-vitest-and-playwright.md)) |
| fake-indexeddb | IndexedDB in tests | Real Dexie code paths, migrations included |
| Playwright | End-to-end tests (`e2e/`) | What jsdom cannot see: layout, the Tour, the service worker |
| Biome | Lint, format, import sorting | One fast tool ([ADR 0005](../adr/0005-biome-replaces-eslint-prettier.md)) |
| ESLint, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-you-might-not-need-an-effect` | The rules Biome cannot express | React Hooks and React Compiler analysis, needless effects, and typed rules such as floating promises |
| husky, lint-staged | Pre-commit | Biome and ESLint on the staged files; safe fixes applied, the rest block |

## Docs and delivery

| Technology | Role | Why |
|---|---|---|
| VitePress, `vitepress-plugin-mermaid`, mermaid | This site | Built from `docs/` and published to GitHub Pages; diagrams written as text |
| GitLab CI and GitHub Actions | Pipelines | The same stages on both: quality, test, build, image ([ADR 0006](../adr/0006-ci-cd-and-container-image-distribution.md)) |
| Docker (nginx image), ghcr.io | Container image | Built and smoke-tested in CI; the public image is on ghcr.io, and the server's image builds from it |

## The server

Fastify, SQLite through Drizzle by default, optional PostgreSQL and S3-compatible storage, Caddy for TLS, run with Docker Compose; REST with HAL, and a Zod contract copied into this repository.
[The server](./05-server.md) covers what the app needs from it.
