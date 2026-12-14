# Synchronizace

Model synchronizace: co se synchronizuje, co vyhraje konflikt, jak se zařízení o změně dozví a jak zmeškané dožene.
Jak engine provede jednu synchronizaci, fronta offline změn, účty a předěl `Remote` jsou popsané v [synchronizaci pro vývojáře](../developers/sync.md).
Model konfliktů je [ADR 0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md) a rámec nasazení a autentizace je [ADR 0018](../adr/0018-the-server-serves-the-pwa.md).
Pojmy ze slovníku (revize, konfliktní kopie, tombstone (záznam o smazání), živá aktualizace, dohnání změn) jsou definované v [`CONTEXT.md`](https://github.com/soukupj00/your-notes-fe/blob/main/CONTEXT.md).

## Problém

Dvě zařízení mohou upravovat stejnou poznámku, zatímco jedno z nich je offline.
Skutečným předmětem sporu je tělo poznámky: je to jeden HTML řetězec a každý bohatší prvek (přílohy, seznamy úkolů) žije uvnitř něj.
Jakákoli strategie, která slučuje `header`, `color` a `state` pole po poli, se tak skutečného konfliktu vůbec nedotkla.

## Model: last-writer-wins na úrovni poznámky, poražené verze se ponechávají

**Server drží revizi pro každou synchronizovanou věc.
Push se zastaralou revizí prohrává; serverová verze se stane poznámkou a verze zařízení se ponechá vedle ní jako běžná poznámka, konfliktní kopie.**

Synchronizace nikdy nezahodí nic, co uživatel napsal.
Vyřešení konfliktu znamená, že člověk přečte dvě poznámky a jednu smaže, nikdy to není něco, co aplikace udělá potichu.
Konfliktní kopie je vystavená, ne skrytá: dostane štítek „Conflicts“ a hlavičku s názvem zařízení a datem, odkud pochází, takže místem, kde je člověk prochází, je existující zobrazení štítku.

### Hranice revizí

| Synchronizovaná věc | Vlastní revize? | Proč |
|---|---|---|
| Poznámka (včetně metadat jejích příloh) | Ano | Agregát; příloha patří právě jedné poznámce a nemá vlastní život |
| Štítek | Ano | Štítek existuje nezávisle na kterékoli poznámce |
| Vazba NoteTag | Ano | Psaní do poznámky na notebooku a současné označení štítkem na telefonu nesmí vytvořit konfliktní kopii: označování štítkem nikdy nekoliduje s psaním |
| Bajty přílohy | Ne | Zapisují se jednou podle id (nové uložení kresby vytvoří nové id), takže jejich přenos je idempotentní `PUT`, pro který žádné pravidlo konfliktu ani není možné |

### Mazání: tombstony

Přesun do koše je změna pole `state` ([ADR 0009](../adr/0009-note-lifecycle-model.md)) a synchronizuje se jako běžná úprava, včetně okna pro vrácení zpět.
Tombstone zapisuje jen trvalé smazání, takže skutečná smazání jsou vzácná a většinou je provádí úklid koše.
Tombstone nese revizi, na které se zařízení naposledy shodlo se serverem, takže na zastaralé trvalé smazání server odpoví `conflict` a novější úprava se nikdy nezahodí.

Server drží tombstony po nastavený počet dní, ve výchozím stavu 90 (`TOMBSTONE_DAYS` v konfiguraci serveru).
Na kurzor starší než toto okno, nebo novější než pořadové číslo (Sequence) serveru po obnovení serveru ze zálohy, server odpoví `410`.
Zařízení se pak synchronizuje znovu od začátku: zahodí své čisté řádky a ponechá ty, které stále dluží.

### Konflikt krok za krokem

Odpověď na push nese řádek ze serveru, takže zařízení vytvoří konfliktní kopii už během push; pull k tomu potřeba není.

```mermaid
sequenceDiagram
    participant A as Zařízení A
    participant S as Server
    participant B as Zařízení B (bylo offline)
    A->>S: push poznámky X na rev 4
    S-->>A: accepted, X má teď rev 5
    Note over B: upravilo X na rev 4, offline
    B->>S: push poznámky X na rev 4
    S-->>B: conflict se serverovou X na rev 5
    Note over B: ponechá si vlastní verzi jako novou poznámku,<br/>konfliktní kopii, a převezme serverovou X
    B->>S: další push: konfliktní kopie (nové id, bez rev)
    S-->>B: accepted na rev 1
```

- Řešení konfliktů vlastní synchronizační engine (`src/sync/engine.ts`, `resolve`), komponenty nikdy.
  Konfliktní kopie se zapisuje přes lokální úložiště jako každá jiná poznámka a její přílohy se naklonují pod novými id, aby každý blob měl jediného vlastníka.
- Štítek konfliktní kopii nemá: vyhrává serverový štítek, protože dva štítky stejného jména by nikomu nepomohly.
- Zastaralé trvalé smazání prohrává stejně: zařízení si novější poznámku vezme zpět, místo aby ji smazalo.
- V opačném případě, kdy toto zařízení upravilo poznámku, kterou jiné zařízení trvale smazalo, se úprava ponechá jako konfliktní kopie, ať už push odpoví `gone`, nebo tombstone dorazí v pull.

## Živá aktualizace a dohnání změn

Každé zařízení dohání změny při startu a kdykoli něco zmeškalo; otevřené zařízení navíc dostává živé aktualizace.

- **Živá aktualizace** je proud signálů přes Server-Sent Events.
  Kdykoli server přijme push, pošle nové pořadové číslo účtu jako `id` události, bez dalšího obsahu.
  Na signál za jeho posledním pull odpoví zařízení stejným pull, jakým by se dotazovalo, a díky `Last-Event-ID` prohlížeče naváže opětovné připojení tam, kde skončilo.
- Signál je jedním z několika spouštěčů ([úplný seznam](../developers/sync.md#jeden-beh)) a dotazování každých pět minut běží vždy, takže proud, který zůstane nedostupný, stojí nanejvýš pět minut; na `Remote` bez proudu signálů se zařízení prostě pravidelně dotazuje.
- Background Sync API se nepoužívá: Safari ho nemá, takže zárukou všude jsou dlužné řádky, které se znovu odešlou při dalším spouštěči.
  Web Push je zamítnut, protože potřebuje relay třetí strany.

## Kurzor

Proud změn (change feed) je kolekce HAL a zařízení do něj nikdy samo nesestavuje URL.

- Kurzor je neprůhledná URL `_links.next`, kterou vydal server; zařízení si ji uloží a sleduje ji stránku po stránce.
- Po dohnání žádné `next` není, takže si zařízení ponechá `_links.resume`, které ukazuje na aktuální pořadové číslo účtu.
- Pořadové číslo je na účet a liší se od revizí jednotlivých řádků; nese ho kurzor i `id` události signálu.
- Stránky nesou silný `ETag` nad svým tělem a server odpovídá `304`, když se nic nezměnilo, takže revalidace je levná.
  Stránka ale není neměnná: znovu upravený řádek se přesune na pozdější pořadové číslo.
