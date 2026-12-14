# Strategie testování

Proč mají testy takovou podobu, jakou mají.
Co běží kde, příkazy a pasti jsou v [testování pro vývojáře](../developers/testing.md); testovací sadu určuje [ADR 0003](../adr/0003-testing-stack-vitest-and-playwright.md).

## Přísně tam, kde je kontrakt, pragmaticky tam, kde jde o vzhled

Red, green, refactor, uplatňované po vrstvách, ne všude stejně:

- **Nejdřív test** u čisté logiky, lokálního úložiště, datových hooků a chování komponent, tedy tam, kde je kontrakt, který je třeba dodržet, například „smazání zobrazí toast s možností vrátit zpět“.
  U uživatelského toku se test v Playwrightu píše před funkcí.
- **Nejdřív postavit, pak testovat** u čistě vizuální práce, jako jsou rozestupy v mřížce poznámek (masonry), stíny a barvy.
  Testy přidané dodatečně zamykají chování a přístupnost (role, popisky, ovládání klávesnicí), nikdy pixely.
- Každé rozšíření, datový hook a uživatelský tok přichází se svými testy ve stejné změně a CI spouští celou sadu.

## Dva runnery, rozdělené podle toho, co vidí

Vitest pod jsdom je rychlý, ale jsdom nemá rozvržení: každý prvek měří jako 0x0.
Cokoli geometrického, například zvýraznění průvodce, mřížka poznámek (masonry) nebo oříznuté tělo karty, proto potřebuje skutečný prohlížeč a Playwright to spouští v desktopové a telefonní šířce.
Service worker a start offline potřebují produkční build, takže mají vlastní běh Playwrightu.
Vitest vidí jen `src/` a Playwright jen `e2e/`, takže žádný z runnerů nesebere soubory toho druhého.

## Jeden kontrakt, dvě implementace

Lokální úložiště specifikuje jedna sada testů chování, která běží proti oběma implementacím, Dexie i paměťové.
Co sada kontroluje, to je lokální úložiště, takže nová implementace se prokáže tím, že sadou projde ([Lokální úložiště](../developers/local-store.md#dve-implementace)).

## Synchronizace bez serveru

Synchronizační engine se zde testuje proti falešnému serveru postavenému z kontraktu komunikace, který vlastní server.
Díky tomu jsou těžké cesty deterministické: konflikt a jeho konfliktní kopie, resynchronizace po příliš starém kurzoru, vyprázdnění fronty offline změn, převzetí a vymazání.
Kontrakt zároveň slouží jako alarm na rozcházení: změna serveru, která rozbije aplikaci, selže na validaci v testech dřív, než selže při používání.
Server se testuje sám ve svém vlastním repozitáři.

## Co se záměrně neautomatizuje

- **Vzhled.** Návrh specifikují měření v `DESIGN.md` a kontroluje se okem v obou šířkách a v obou motivech; pixelové testy byly vzhledem k tomu, co zachytí, vyhodnoceny jako křehké.
- **Instalace aplikace** na skutečné telefony, kterou emulátor věrně nenapodobí.
- **Synchronizace dvou skutečných zařízení přes skutečný server.** Pipeline napříč oběma repozitáři by stála víc, než kolik by odhalila, takže jde o ruční kontrolu a součást uživatelského testování.
