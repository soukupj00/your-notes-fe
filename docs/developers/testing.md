# Testing

Tests are written first where there is a contract to hold, and after the fact where there is only a look to get right ([ADR 0003](../adr/0003-testing-stack-vitest-and-playwright.md)).
Every extension, data hook and user flow lands with its tests in the same change.

```bash
pnpm test         # Vitest: unit, component and data tests, under src/
pnpm test:e2e     # Playwright against pnpm dev, at a desktop and a phone width, under e2e/
pnpm test:e2e:pwa # Playwright against the production build: the service worker and offline start
pnpm check        # Biome
pnpm lint         # ESLint: the React Hooks and typed rules Biome cannot express
pnpm docs:screenshots # retakes the site's screenshots from demo Notes, through the production build
```

The first Playwright run on a machine needs `pnpm exec playwright install chromium`.
Vitest sees only `src/`, and Playwright only `e2e/`.
Shared Vitest helpers are in `src/test/`: the test store (`store.tsx`), rendering inside the router (`renderRoute.tsx`, `renderInRouter.tsx`), a viewport and pointer (`viewport.ts`), the fake server (`fakeServer.ts`), and a real Draft (`draft.ts`).

## What is tested where

| Level | Runner | What it checks |
|---|---|---|
| Pure logic | Vitest | `src/lib`: search, backup, colours, Feed rank, reminders, the Tour's rules |
| Local Store | Vitest with `fake-indexeddb` | One contract suite run against both implementations, plus the Dexie migrations |
| Hooks | Vitest and Testing Library | Live reads follow writes; mutations are atomic |
| Components | Vitest, Testing Library and user-event | Behaviour, roles, labels and keyboard use, never pixels |
| Cross-cutting | Vitest | The translation bundles agree; every colour is inside sRGB |
| Sync | Vitest and a fake server built from the contract | Push, pull, conflicts, resync, adopt and erase |
| End to end | Playwright | What jsdom cannot see: the Tour, capture, Checklists, Share Links |

A user flow gets its Playwright test before the feature.
Near-identical tests are one table-driven test.

## Traps

- **jsdom measures every element as 0x0.**
  Anything that depends on layout, such as the Tour's spotlight or the masonry wall, needs Playwright.
- **jsdom reads a stored Blob back as a plain object.**
  A test that round-trips a Blob runs under `// @vitest-environment node`.
- **Drag and drop with the keyboard needs `getBoundingClientRect` stubbed** in jsdom; restore the spy afterwards.
- **IndexedDB skips rows whose indexed field is `undefined`**, which is why each migration has its own test.

## What stays manual

How it looks, installing the app on real phones, and two real Devices syncing through a real server.
[Testing strategy](../architecture/08-testing.md#what-is-deliberately-not-automated) says why.

## CI

GitLab (`.gitlab-ci.yml`) and GitHub Actions (`.github/workflows/ci.yml`) run the same stages ([ADR 0006](../adr/0006-ci-cd-and-container-image-distribution.md)):

1. **Quality:** Biome, ESLint and the type check, plus a secret scan (GitLab's SAST and Secret Detection templates; gitleaks on GitHub, which fails the run).
2. **Test:** Vitest and both Playwright runs.
3. **Build:** `pnpm build`.
4. **Image**, on `main` and on a `v*.*.*` tag: the container image is built, smoke-tested by running it and asking for `/` and a client route, and published.

Before a commit, husky runs Biome and ESLint on the staged files; safe fixes are applied and anything else blocks the commit.
