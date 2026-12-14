# Synchronizace

Synchronizace sladí lokální úložiště zařízení se vzdáleným úložištěm (Remote), aby ostatní zařízení téhož člověka viděla stejné poznámky.
Aplikace nikdy nečte ze vzdáleného úložiště, aby něco zobrazila; čte lokální úložiště a synchronizace ho udržuje aktuální.
Tato stránka je pohled vývojáře: jak kód spouští synchronizaci a kde ji měnit.
[Synchronizace v referenční dokumentaci](../architecture/04-sync.md) popisuje model: co má revizi, jak probíhá konflikt, živé aktualizace a kurzor.

## Model ve zkratce

**Last-writer-wins na úrovni poznámky, s ponecháním poražené verze** ([ADR 0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md)).
Server drží pro každý synchronizovaný řádek **revizi** a zařízení vždy jen hlásí revizi, kterou dostalo.
Push (odeslání změn), který nese zastaralou revizi, prohrává: verze ze serveru se stane poznámkou a zařízení si svou vlastní ponechá vedle ní jako **konfliktní kopii** s názvem `Groceries (conflict from Pixel 8, 2026-09-28)` a štítkem „Conflicts“.
Synchronizace tak nikdy nezahodí, co někdo napsal.

## Fronta offline změn je dotaz

Serveru se dluží aktuální stav každého změněného řádku, ne historie toho, jak k němu došlo.
Každý zápis proto ve stejné transakci úložiště označí svůj řádek jako změněný (dirty) a fronta je prostě množina změněných řádků (`store.sync.dirty()`).
Deset offline úprav jedné poznámky dluží jeden push a neexistuje žádný druhý záznam, který by po pádu mohl s řádky nesouhlasit.

Mazání je jedinou výjimkou z pravidla „zápis je řádek“.
Přesunutí poznámky do koše je běžná změna pole a synchronizuje se jako každá úprava.
Řádek odstraní jen trvalé smazání a zanechá po sobě **tombstone** (záznam o smazání) nesoucí revizi, na které se zařízení naposledy shodlo se serverem, takže zastaralé trvalé smazání nemůže zahodit novější úpravu provedenou jinde.

## Jeden běh

`src/sync/engine.ts` spouští vždy jen jednu synchronizaci najednou:

1. **Push** toho, co je dlužné, po dávkách: poznámky před štítky, štítky před vazbami, vazby před tombstony.
   Server odpoví jedním výsledkem na řádek: `accepted`, `conflict` se svým vlastním řádkem, nebo `gone` pro id, které má tombstone.
   `conflict` u poznámky vytvoří konfliktní kopii; u štítku prostě vyhraje štítek ze serveru.
2. **Pull** (stažení změn) toho, co zařízení zmeškalo, stránku po stránce.
   Kurzorem je neprůhledný odkaz `next`, který vydal server; zařízení si ho uloží a nikdy samo neskládá URL.
   Kurzor, který je pro server příliš starý, dostane odpověď `410` a zařízení se synchronizuje znovu od začátku: zahodí své čisté řádky a ponechá ty, které stále dluží.
3. **Přenos bajtů příloh** (`src/sync/attachments.ts`), až na konci, aby nikdy nezdržel řádky daného běhu.
   Nahoru jde všechno, náhledy jako první, a jen pro poznámky, které server už zná.
   Směrem dolů přijdou náhledy hned, protože je potřebuje přehled; plné bajty přijdou, až je někdo otevře, pokud není zapnuté „Uchovávat všechny přílohy“.
   Náhled je samostatný blob pojmenovaný podle `thumbnailId` přílohy, a proto může cestovat před plnými bajty.
   Dokud bajty nedorazí, ukazuje node view přílohy zástupný prvek místo rozbitého prvku.

`src/sync/loop.ts` rozhoduje, kdy synchronizaci spustit: při startu, chvíli po lokální úpravě, když se prohlížeč vrátí online nebo se karta stane viditelnou, když proud signálů ze serveru oznámí, že push provedlo jiné zařízení, a při pravidelném dotazování každých pět minut.
Běh, po kterém zůstane něco dlužné, ať řádky, nebo bajty, se spustí znovu s prodlevou, která se zdvojnásobuje až do intervalu dotazování, takže selhávající server ho nikdy neroztočí naprázdno.
Odpověď `401` smyčku zastaví a ohlásí, že zařízení bylo odhlášeno.
`SyncProvider` smyčku jen spouští a zastavuje; komponenty na synchronizaci nikdy nesahají.

## Předěl Remote

Synchronizace mluví se dvěma rozhraními v `src/data/Remote.ts`, ne s HTTP: engine s `Remote` a `AccountProvider` s `AccountService`.

- **`Remote`** je pouze replikace: `identity`, `push`, `pull`, `putBlob`, `getBlob` a volitelný proud `hints` pro živé aktualizace.
  Na vzdálené úložiště bez `hints` se aplikace prostě pravidelně dotazuje.
- **`AccountService`** je vše, co se týká lidí: relace, zařízení, párovací odkazy, pozvánky, odkazy pro sdílení.
  Implementuje ho jen vlastní server a obrazovky účtu se vykreslí, jen když je nějaký nastavený.

Obě rozhraní jsou pro vlastní server implementována v `src/data/http/`.
Každá odpověď se parsuje schématy Zod z kontraktu komunikace, `src/contract/index.ts`, takže změna na serveru, která aplikaci rozbije, selže hlasitě na hranici.
Kontrakt patří do repozitáře serveru a sem ho kopíruje `pnpm contract:pull`; nikdy ho zde neupravujte.

Chcete-li synchronizovat s něčím vlastním, implementujte proti tomu `Remote` a předejte ho `App` v `src/main.tsx` místo `createHalRemote`.
Dnes se smyčka spustí, jakmile je přihlášen účet, a účet pochází z `AccountService`, takže vzdálené úložiště bez účtů potřebuje ještě malou změnu v `SyncProvider`, která mu dodá id účtu.

## Účty a lokální úložiště

- **Převzetí při prvním přihlášení.** Databáze, která nikdy nebyla připojena k účtu, označí všechny řádky jako dlužné a odešle je všechny; id jsou náhodná UUID, takže se nemohou srazit.
- **Smazání při odhlášení.** Odhlášení vymaže lokální úložiště, takže další člověk na sdíleném notebooku nikdy nepřevezme cizí poznámky.
  Dokud je cokoli dlužné, je odhlášení odmítnuto a místo toho nabídne zálohu.
- Záhlaví editoru ukazuje, jestli je otevřená poznámka uložená na tomto zařízení, synchronizuje se, je synchronizovaná, nebo čeká na server ([ADR 0029](../adr/0029-the-editor-shows-the-open-notes-sync-state.md)); Nastavení ukazuje počet čekajících změn.

## Testování

Engine i smyčka jsou testovány v `src/sync/` proti falešnému serveru postavenému ze stejného kontraktu, takže konflikty, opakované synchronizace i offline fronta jsou deterministické.
Dvě skutečná zařízení proti skutečnému serveru zůstávají ruční kontrolou.
