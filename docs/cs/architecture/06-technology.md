# Technologie a balíčky

Všechny použité technologie, seskupené podle účelu, s důvodem, proč tu jsou.
Verze jsou v `package.json`.
Celý seznam formuje jedno produktové omezení: **žádné externí síťové požadavky za běhu** (žádné CDN pro písma, žádná analytika, žádné vzdálené zdroje) a velikost bundlu je náklad, který uživatel pocítí při instalaci aplikace.

## Platforma

| Technologie | Role | Zdůvodnění |
|---|---|---|
| React | UI framework | Moderní hooky a concurrent vykreslování |
| TypeScript (strict, `erasableSyntaxOnly`) | Jazyk | Typování od začátku do konce, od řádků lokálního úložiště až po parametry rout |
| Vite, `@vitejs/plugin-react` | Build a dev server | Rychlé znovunačítání; hostitel pluginů pro PWA, router a Tailwind |
| Node 24 (`.nvmrc`), pnpm přes corepack (`packageManager`) | Toolchain | Jeden připnutý správce balíčků, deterministické instalace |

## Routování a validace

| Technologie | Role | Zdůvodnění |
|---|---|---|
| TanStack Router, `@tanstack/router-plugin` | Souborové routování | **Typované search parametry**: URL drží, na co se uživatel dívá, takže rozhodly validované parametry ([ADR 0008](../adr/0008-tanstack-router-over-react-router.md)); `routeTree.gen.ts` je generovaný a commitnutý |
| Zod | Validace za běhu | Parametry URL, předvolby, manifesty záloh (volně, aby neznámá budoucí pole přežila cestu tam a zpět) a každá odpověď serveru |

Žádná knihovna pro klientský stav není: pokrývají ho živá čtení lokálního úložiště, URL a několik malých kontextů ([Architektura](./01-architecture.md#model-stavu-tri-domovy-zvolene-podle-zivotnosti)).

## Data

| Technologie | Role | Zdůvodnění |
|---|---|---|
| Dexie | Obal nad IndexedDB, výchozí lokální úložiště | Verzované schéma s migracemi, transakce a sledování změn ([ADR 0001](../adr/0001-local-first-storage-with-dexie.md)); importuje se jen uvnitř `src/data` |
| Vlastní `Live<T>` a `useLive` úložiště (`src/data/live.ts`, `src/data/useLive.ts`) | Reaktivní čtení | Čtení, které UI sleduje, je drobný observable, takže z lokálního úložiště neprosakuje žádný hook Dexie ([ADR 0020](../adr/0020-the-local-store-seam.md)) |
| `crypto.randomUUID` (přes `mintId`, `src/lib/rows.ts`) | Id | Bez kolizí napříč zařízeními, na čemž stojí převzetí poznámek při prvním přihlášení |
| fractional-indexing | Pořadí štítků | Pozice štítku je klíč mezi jeho sousedy, takže přetažení po tom prvním zapíše jen přesunutý štítek ([ADR 0027](../adr/0027-label-order-is-a-synced-fractional-position.md)) |
| fflate | Záloha do zipu | Malý a rychlý; celé úložiště ven i zpět |

## Editor

| Technologie | Role | Zdůvodnění |
|---|---|---|
| TipTap 3 (`@tiptap/*`) | Editor formátovaného textu | Postavený na ProseMirroru, jedno rozšíření na každou schopnost, což odpovídá vlastnímu vzoru tlačítek aplikace ([ADR 0004](../adr/0004-canonical-editor-toolbar-pattern.md)) |
| `@tiptap/suggestion`, `@floating-ui/dom` | Nabídka lomítka | Rozpozná spouštěč `/`; umístí nabídku vedle kurzoru |
| KaTeX (`@tiptap/extension-mathematics`) | Matematika | Vykreslovaná lokálně, žádné CDN |
| `@excalidraw/excalidraw` | Kresby | Scény uložené jako přílohy, upravované v dialogu, na kartě zobrazené jako uložené SVG |
| DOMPurify | Sanitizace HTML | Tělo poznámky je uložené HTML, které se před vykreslením mimo editor sanitizuje |

## UI a design systém

| Technologie | Role | Zdůvodnění |
|---|---|---|
| Tailwind CSS 4, `@tailwindcss/vite` | Stylování | Konfigurace v CSS; tokeny OKLCH v `globals.css` jsou jediným zdrojem barev |
| `@tailwindcss/typography`, tw-animate-css | Formátovaný text a animace příchodu a odchodu | Styly textu v těle poznámky; animační utility, které používají vendorované komponenty shadcn |
| Primitiva Radix UI, vendorované shadcn | Přístupné komponenty | Dialog, popover, tooltip, select, switch a toolbar se zabudovanou přístupností; vendorované, aby je šlo měnit ([ADR 0010](../adr/0010-shadcn-sidebar-as-nav-shell.md)) |
| class-variance-authority, clsx, tailwind-merge | Skládání tříd | Idiom shadcn; `cn` (`lib/utils.ts`) zná vlastní tokeny aplikace |
| Motion | Animace | Každá animace podléhá omezení pohybu |
| lucide-react | Ikony | V kódu funkcí se importují přímo; konfigurace tlačítek lišty editoru místo toho pojmenují ikonu textovým klíčem do `src/components/icons/icons.ts` ([ADR 0004](../adr/0004-canonical-editor-toolbar-pattern.md)) |
| `@dnd-kit/*` | Drag and drop | Řadí lištu editoru, štítky a způsoby začátku v rychlém psaní přes jediný `ui/SortableList.tsx`, ukazatelem, klávesnicí nebo nabídkou Posunout nahoru a Posunout dolů ([ADR 0011](../adr/0011-toolbar-items-and-families.md)) |
| `@fontsource-variable/*` (Bricolage Grotesque, Work Sans) | Písma | Přibalená, protože CDN pro písma by porušilo pravidlo žádných požadavků za běhu |
| sonner | Toasty | Vrácení akce a upozornění na konflikt |
| fuse.js | Fuzzy vyhledávání | Řazené vyhledávání v paměti nad přehledem; žádný index k údržbě |
| w3c-keyname | Klávesové zkratky | Pojmenuje stisk klávesy stejně jako ProseMirror, takže nahrávání zkratky i každé její rozpoznávání se shodnou (`lib/key-combo.ts`, [ADR 0026](../adr/0026-shortcuts-are-one-preference-matched-by-one-key-name.md)) |
| driver.js | Zvýraznění v průvodci | Jediná knihovna, které se průvodce dotýká; jeho logika v `lib/tour/` neimportuje ani ji, ani React ([ADR 0024](../adr/0024-a-welcome-at-launch-the-tour-in-settings.md)) |
| uqr | QR kódy | Vykreslí párovací odkaz jako QR kód, lokálně |
| react-colorful, color, country-flag-icons | Drobné utility | Výběr barvy, výpočty s barvami, vlajky jazyků |

## PWA a jazyky

| Technologie | Role | Zdůvodnění |
|---|---|---|
| vite-plugin-pwa (Workbox), workbox-window | Service worker, manifest, precache | `registerType: 'prompt'` pro aktualizaci, kterou uživatel přijme |
| i18next, react-i18next, `i18next-http-backend`, `i18next-browser-languagedetector` | Jazyky | Angličtina a čeština, angličtina jako záložní jazyk; balíčky se proti sobě testují |

## Testování a kvalita

| Technologie | Role | Zdůvodnění |
|---|---|---|
| Vitest, Testing Library (`react`, `user-event`, `jest-dom`), jsdom | Unit, komponentové a datové testy | Chování a kontrakty, ne pixely ([ADR 0003](../adr/0003-testing-stack-vitest-and-playwright.md)) |
| fake-indexeddb | IndexedDB v testech | Skutečné cesty kódu Dexie, včetně migrací |
| Playwright | End-to-end testy (`e2e/`) | To, co jsdom nevidí: rozvržení, průvodce, service worker |
| Biome | Lint, formátování, řazení importů | Jeden rychlý nástroj ([ADR 0005](../adr/0005-biome-replaces-eslint-prettier.md)) |
| ESLint, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-you-might-not-need-an-effect` | Pravidla, která Biome vyjádřit neumí | Analýza React Hooks a React Compileru, zbytečné efekty a typová pravidla, například neošetřené promisy |
| husky, lint-staged | Pre-commit | Biome a ESLint na stagovaných souborech; bezpečné opravy se aplikují, zbytek commit zablokuje |

## Dokumentace a doručení

| Technologie | Role | Zdůvodnění |
|---|---|---|
| VitePress, `vitepress-plugin-mermaid`, mermaid | Tento web | Sestavuje se z `docs/` a publikuje na GitHub Pages; diagramy se píšou jako text |
| GitLab CI a GitHub Actions | Pipeline | Na obou stejné fáze: quality, test, build, image ([ADR 0006](../adr/0006-ci-cd-and-container-image-distribution.md)) |
| Docker (image s nginx), ghcr.io | Container image | Sestavený a ověřený smoke testem v CI; veřejný image je na ghcr.io a image serveru se staví z něj |

## Server

Fastify, ve výchozím stavu SQLite přes Drizzle, volitelně PostgreSQL a úložiště kompatibilní s S3, Caddy pro TLS, spouštěné přes Docker Compose; REST s HAL a kontrakt Zod zkopírovaný do tohoto repozitáře.
Co aplikace od serveru potřebuje, popisuje stránka [Server](./05-server.md).
