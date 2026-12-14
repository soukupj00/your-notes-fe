# Pro vývojáře

YourNotes je jednostránková aplikace v Reactu, která se instaluje jako PWA a vše uchovává v IndexedDB prohlížeče.
Je úplná i bez serveru; [server](https://soukupj00.github.io/your-notes-be/cs/developers/) žije ve vlastním repozitáři a přidává synchronizaci.
Pojmy používané zde, jako poznámka, štítek, příloha, lokální úložiště a vzdálené úložiště, definuje [`CONTEXT.md`](https://github.com/soukupj00/your-notes-fe/blob/main/CONTEXT.md).

## Vývoj

Potřebuje Node 24 a pnpm přes corepack (`corepack enable`).

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # Vitest
pnpm test:e2e     # Playwright; Testing covers the first run
pnpm check        # Biome: lint and format
pnpm lint         # ESLint: the React Hooks and typed rules Biome cannot express
pnpm build        # type-check and build into dist/
pnpm docs:dev     # this site
```

Pro obrazovky účtu a synchronizace (Nastavení, `/pair`) spusťte vedle i `pnpm dev` serveru, z jeho repozitáře naklonovaného vedle tohoto.
Vite na něj přeposílá `/api` a `/health` na portu 3000.
Párovací odkaz, který server vypíše, míří na port 3000, takže jeho `/pair#<code>` otevřete místo toho na portu 5173.
`pnpm contract:pull` kopíruje kontrakt komunikace z klonu repozitáře serveru a očekává ho ve složce `ni-dip-be` vedle tohoto repozitáře.

Chcete-li synchronizaci vyzkoušet na skutečném telefonu, musí server tuto aplikaci servírovat přes `https`.
Návod serveru [Vyzkoušejte to na telefonu](https://soukupj00.github.io/your-notes-be/cs/developers/#vyzkouseni-na-telefonu) ukazuje jak, s `pnpm build` zde a Tailscale.

## Repozitář

| Cesta | Co tam je |
|---|---|
| `src/main.tsx` | Sestaví lokální úložiště a HTTP klienta, pak vykreslí aplikaci |
| `src/App.tsx` | Kořen kompozice: všechny providery kolem routeru |
| `src/routes/` | Routy založené na souborech; tenké, vyberou rozsah přehledu (feed) a titulek |
| `src/pages/`, `src/components/` | Pohledy, karta, editor, navigační kostra, Nastavení |
| `src/context/` | Providery pro celou aplikaci: motiv, předvolby, účet, synchronizace, průvodce |
| `src/hooks/` | Sdílené hooky; `src/hooks/data/` je jediná cesta, jak komponenty čtou a zapisují poznámky, štítky a přílohy |
| `src/data/` | Rozhraní lokálního úložiště, jeho dvě implementace a HTTP klient serveru |
| `src/models.ts` | Doménové typy: Note, Tag, NoteTag, Attachment |
| `src/sync/` | Synchronizační engine a jeho smyčka, čistý TypeScript |
| `src/lib/` | Logika bez vlastních hooků a komponent: vyhledávání, záloha, barvy, připomenutí, pravidla průvodce |
| `src/styles/` | `globals.css`, designové tokeny a konfigurace Tailwindu |
| `src/test/` | Sdílené pomocné funkce testů: testovací úložiště, routing, viewport, falešný server |
| `src/contract/` | Kontrakt komunikace se serverem, zkopírovaný ze serveru pomocí `pnpm contract:pull`; zde se nikdy needituje |
| `public/locales/` | Překlady, jedna složka na jazyk |
| `e2e/` | Testy v Playwrightu |

Závislosti míří jen dolů, od rout přes pohledy a komponenty k datovým hookům a lokálnímu úložišti.
Stav má tři domovy, zvolené podle toho, jak dlouho žije: URL, lokální úložiště a stav Reactu pro pomíjivé věci.
[Architektura](../architecture/01-architecture.md#vrstvy-frontendu) ukazuje diagram vrstev a jeho důvody.

## Mapa funkcí

Kde jednotlivé funkce žijí a jaké rozhodnutí za nimi stojí.
Cesty jsou relativní k `src/`.

| Funkce | Kde | Rozhodnutí |
|---|---|---|
| Otevření poznámky: Draft, Intent, parametr URL `note` | `lib/draft.ts`, `lib/intent.ts`, `hooks/useOpenNote.ts`, `components/notes/NoteEditorDialog.tsx` | [0014](../adr/0014-the-open-note-lives-in-the-url.md) |
| Přehled (feed): vyhledávání, řazení a držené pořadí (Rank) | `hooks/data/useNoteFeed.ts`, `lib/note-search.ts`, `lib/note-search-params.ts`, `lib/feed-rank.ts`, `components/notes/SortMenu.tsx` | [0012](../adr/0012-feed-rank-is-held-membership-is-live.md), [0025](../adr/0025-the-closed-note-takes-its-sorted-place.md) |
| Připnuté poznámky nahoře | `hooks/data/useNoteFeed.ts` (`floatPinned`), `components/cards/CardPin.tsx` | [0009](../adr/0009-note-lifecycle-model.md) |
| Rozvržení Masonry a Stack | `components/notes/NoteFeed.tsx`, `lib/note-feed-layout.ts`, `hooks/useNoteFeedLayout.ts`, `context/viewModeProvider.tsx` | - |
| Způsoby začátku v rychlém psaní | `components/notes/quickCaptureActions.ts`, `QuickCaptureBar.tsx`, `DesktopCaptureBar.tsx`, `useStartPicker.tsx` | - |
| Štítky a jejich pořadí | `pages/labels.tsx`, `components/tags/`, `lib/label-order.ts`, `components/ui/SortableList.tsx` | [0027](../adr/0027-label-order-is-a-synced-fractional-position.md) |
| Připomenutí a jejich předání (Hand-off) | `lib/reminder.ts`, `lib/reminder-ics.ts`, `lib/hand-off.ts`, `components/reminders/`, `components/notes/useNoteReminder.ts` | [0021](../adr/0021-reminders-are-handed-off-to-the-calendar.md) |
| Úvod: uvítání a průvodce | `lib/tour/` (bez Reactu a driver.js), `context/TourProvider.tsx`, `components/tour/` | [0024](../adr/0024-a-welcome-at-launch-the-tour-in-settings.md) |
| Záloha a import | `lib/backup.ts`, `lib/export-backup.ts`, `hooks/data/useBackup.ts`, `components/settings/BackupSection.tsx` | [0019](../adr/0019-import-replaces-restore.md) |
| Klávesové zkratky | `lib/shortcuts.ts`, `lib/key-combo.ts`, `lib/app-shortcut.ts`, `hooks/useKeyboardAffordances.ts`, `components/editor/extensions/Shortcuts/` | [0026](../adr/0026-shortcuts-are-one-preference-matched-by-one-key-name.md), [0028](../adr/0028-a-hardware-key-earns-keyboard-affordances.md) |
| Předvolby | `context/PreferencesProvider.tsx`, `components/DocumentPreferences.tsx`, `pages/settings/` | - |
| Účty, párování a odkazy pro sdílení | `context/AccountProvider.tsx`, `data/http/`, `components/account/`, `pages/pair.tsx`, `pages/share.tsx`, `components/share/` | [0018](../adr/0018-the-server-serves-the-pwa.md) |
| Synchronizace | `sync/`, `context/SyncProvider.tsx`, `data/Remote.ts` | [0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md) |
| PWA shell: aktualizace, instalace, Content Security Policy | `lib/registerServiceWorker.ts`, `lib/appUpdate.ts`, `components/pwa/`, `context/PwaInstallProvider.tsx`, `vite.config.ts` | - |
| Pomocné funkce testů | `test/` ([Testování](./testing.md)) | [0003](../adr/0003-testing-stack-vitest-and-playwright.md) |

## Návody

- [Lokální úložiště](./local-store.md): předěl, přes který jde veškerá perzistence, a jak si přinést vlastní implementaci.
- [Synchronizace](./sync.md): revize, fronta offline změn, konfliktní kopie a předěl Remote.
- [Editor](./editor.md): rozšíření TipTapu, lišta editoru a přidání nového druhu přílohy.
- [Jazyky](./i18n.md): překladové balíčky a přidání jazyka.
- [Design](./design.md): vizuální pravidla, která každá změna UI dodržuje.
- [Testování](./testing.md): co se testuje kde a co zůstává ruční.

Referenční kapitoly jdou hlouběji: [architektura](../architecture/01-architecture.md), [databáze](../architecture/03-database.md), [synchronizace](../architecture/04-sync.md), [server](../architecture/05-server.md), [technologie](../architecture/06-technology.md) a [testování](../architecture/08-testing.md).
Každé rozhodnutí a jeho důvody jsou v [záznamech o rozhodnutích](../adr/).

## Konvence

- Jen pnpm, nikdy npm ani yarn.
- Rozhraní a továrny na closures, nikdy třídy ([ADR 0022](../adr/0022-interfaces-and-closures-not-classes.md)).
- Id pochází jen z `mintId` a každý řádek vzniká přes továrnu v `src/lib/rows.ts`.
- Barvy se ukládají jako tokeny palety, nikdy jako surové hodnoty, aby jim motiv a paleta pro barvoslepé mohly přiřadit jiné hodnoty.
- Každý nový text vychází v angličtině i češtině.
- Zdrojový soubor by měl mít méně než 500 řádků; vendorovaný kód shadcn (většina `src/components/ui/`) je výjimkou a několik souborů, například `globals.css`, tuto hranici překračuje.
- Generované a zkopírované soubory (`src/routeTree.gen.ts`, `src/contract/index.ts`) se nikdy needitují.
- Testy přicházejí spolu se změnou; [Testování](./testing.md) říká, jaký druh.

## Release

Image serveru se staví z image tohoto repozitáře, proto se tento repozitář vydává jako první.

1. Zvyšte `version` v `package.json` a proveďte merge do `main`; CI publikuje image jako `latest`.
2. Označte ten commit tagem `v0.x.y` a pushněte tag; CI image sestaví, otestuje smoke testem a publikuje pod tímto tagem.
3. Vydejte server, jak popisují [jeho kroky vydání](https://soukupj00.github.io/your-notes-be/cs/developers/#vydani).
   Tag serveru se staví na image tohoto repozitáře se stejným tagem, proto ho tagujte až poté, co pipeline z kroku 2 tento image publikuje.

Tento web se sestavuje a publikuje na GitHub Pages při každém pushi do `main`.
