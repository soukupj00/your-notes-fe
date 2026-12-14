# Databáze a schéma

Veškerá perzistence je v IndexedDB, přístupná přes **Dexie** (`src/data/dexie/db.ts`); doménové modely jsou v `src/models.ts`.
Aplikace k ní přistupuje jen přes rozhraní `LocalStore` ([ADR 0020](../adr/0020-the-local-store-seam.md)): Dexie je výchozí implementace, vedle ní je k dispozici implementace v paměti a proti oběma běží jedna sada kontraktových testů.
IndexedDB byla zvolena před alternativami kvůli skutečnému ukládání blobů, transakcím, indexům a kvótě úložiště, kterou aplikace na poznámky s médii potřebuje ([ADR 0001](../adr/0001-local-first-storage-with-dexie.md)); bajty příloh se ukládají jako nativní `Blob`y, ne jako base64 ([ADR 0007](../adr/0007-blob-over-base64-for-attachment-payloads.md)).

Předvolby v databázi nejsou: žijí v `localStorage`, protože patří k zařízení.
Tabulka `settings` drží jen evidenci, kterou lokální úložiště vystavuje jako `meta` (kurzor synchronizace a připojený účet).

## Entitní model

```mermaid
erDiagram
    NOTE ||--o{ NOTE_TAG : "označena"
    TAG ||--o{ NOTE_TAG : "označuje"
    NOTE ||--o{ ATTACHMENT : "vlastní (kaskádové mazání)"
    NOTE {
        string id "uuid"
        string header "volitelný"
        string body "HTML formátovaného textu; odkazuje na přílohy podle id"
        string state "active | archived | trashed (indexováno)"
        string pinnedAt "ISO; přítomnost = připnutá, hodnota řadí připnuté"
        string color "token palety, nikdy surová hodnota"
        string trashedAt "ISO; řídí 30denní úklid trvalého smazání"
        string remindAt "místní čas YYYY-MM-DDTHH:mm; připomenutí"
        string repeat "daily | weekly | monthly | yearly; chybí = jednou"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    TAG {
        string id "uuid"
        string name
        string color "token palety"
        string position "klíč pořadí štítku, base-62; chybí = A až Z (ADR 0027)"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    NOTE_TAG {
        string noteId "část PK, FK"
        string tagId "část PK, FK"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    ATTACHMENT {
        string id "uuid"
        string noteId "FK, právě jeden vlastník"
        string kind "image | audio | video | file | excalidraw"
        string mime
        Blob blob "autoritativní bajty, zapsané jednou podle id"
        Blob thumbnail "náhled obrázku nebo videa (WebP <=512px)"
        string thumbnailId "vlastní id blobu náhledu na serveru"
        string preview "SVG snímek excalidraw"
        string name "původní název souboru"
        number size
        number width_height_duration "metadata podle druhu"
        string createdAt "ISO"
        string updatedAt "ISO"
    }
    SETTING {
        string key "PK"
        any value "např. kurzor synchronizace"
    }
```

Konvence: každé id je UUID vytvořené funkcí `mintId` (`src/lib/rows.ts`); každé časové razítko je řetězec ISO, s výjimkou `remindAt` u připomenutí, což je řetězec místního času ([ADR 0021](../adr/0021-reminders-are-handed-off-to-the-calendar.md)).
Synchronizované řádky nesou také stav synchronizace soukromý pro úložiště (níže) a úložiště `tombstones` eviduje trvalá smazání, která server ještě musí dostat.

Pravidla, která schéma dodržuje:

- **Tělo poznámky je páteří agregátu.**
  Přílohy a seznamy úkolů žijí uvnitř HTML těla poznámky jako odkazy (`data-attachment-id`), ne vedle něj jako sourozenecké kolekce.
  Tabulka `attachments` vlastní bajty; tělo poznámky rozhoduje, které se zobrazí a kde.
  Právě to také určuje model konfliktů při synchronizaci ([Synchronizace](./04-sync.md)).
- **Jedna tabulka `attachments`** s diskriminátorem `kind` slouží všem druhům médií, takže úložiště, akce i úklid jsou společné.
- **`NoteTag` je skutečná spojovací tabulka** (složený primární klíč `[noteId+tagId]`), protože štítek žije nezávisle na kterékoli poznámce.
  Vazba je vlastním synchronizovaným řádkem, takže označování štítkem nikdy nekoliduje s psaním.
- **Osiřelé přílohy se uklízejí, nehoní se.**
  Odebrání odkazu na přílohu bajty hned nesmaže, protože vrácení zpět v editoru ji může obnovit; úklid při zavření editoru a při startu aplikace uvolní neodkazované řádky.
  Trvalé smazání používá tentýž úklid.

Existuje jedna denormalizace: `Note.tags?: Tag[]` je volitelné předem načtené přepsání, které využívá `NoteCard`; když chybí, vrací se `NoteCard` k živému čtení `useTagsForNote`.
Zdrojem pravdy zůstává spojovací tabulka.

## Verze schématu

Řetězce Dexie deklarují *indexy*, ne sloupce - neindexovaná pole jsou zdarma, a to určuje, kdy je navýšení verze vůbec potřeba.

| Verze | Změna | Migrace |
|---|---|---|
| v1 | `notes`, tabulky podle typu `images`/`audios`/`files`, `tags`, `noteTags` | - |
| v2 | Sloučení nikdy nenaplněných mediálních tabulek podle typu do jedné `attachments` (`id, noteId, kind`) | Není potřeba (do úložišť se nikdy nezapisovalo) |
| v3 | Životní cyklus poznámky ([ADR 0009](../adr/0009-note-lifecycle-model.md)): indexy `state`, `pinnedAt`, `trashedAt`; vyřazení mrtvého pole `checklist` | **Nutný `.upgrade()`**: `state` je indexované a IndexedDB vynechává řádky, jejichž indexovaná vlastnost je `undefined` - bez doplnění `state: 'active'` do existujících řádků by každá poznámka z doby před v3 tiše zmizela z dotazů `where('state')` |
| v4 | Úložiště klíč-hodnota `settings` | Žádná |
| v5 | Metadata synchronizace: indexovaný příznak změny na `notes`, `tags`, `noteTags`; úložiště `tombstones` | Žádná: chybějící `rev` správně znamená „nikdy neodesláno“ |

Ponaučení z v3 je pravidlem pro každou změnu schématu: [Změna schématu Dexie](../developers/local-store.md#zmena-schematu-dexie).

Když jedna karta databázi povýší, každá další se znovu načte do novějšího kódu (`versionchange` v `src/data/dexie/db.ts`, přes service worker v `lib/appUpdate.ts`), takže starý kód nikdy nezapíše řádky ve starém tvaru.

## Metadata synchronizace (v5)

Tvar stanovuje [ADR 0017](../adr/0017-note-level-last-writer-wins-with-conflicted-copies.md); pravidla jsou v [`src/data/CLAUDE.md`](https://github.com/soukupj00/your-notes-fe/blob/main/src/data/CLAUDE.md).

- **`rev` + indexovaný příznak změny** na `notes`, `tags`, `noteTags`. `rev` je serverová revize, se kterou se řádek naposledy shodoval; chybějící hodnota znamená, že řádek nebyl nikdy odeslán - což přesně odpovídá databázi z doby před synchronizací, takže nebylo potřeba nic doplňovat.
  Obojí je soukromé pro úložiště: žádné čtení je nevrací, takže žádný volající nemůže do zápisu zanést zastaralou revizi; jedinou výjimkou je `notes.owed(id)`, tedy jestli se jedna poznámka dluží ([ADR 0029](../adr/0029-the-editor-shows-the-open-notes-sync-state.md)).
- **Fronta offline změn je dotaz, ne tabulka**: řádky s příznakem změny. Úložiště fronty záměrně neexistuje - byl by to druhý zdroj pravdy, který by po pádu mohl zůstat v rozporu se samotnými řádky.
- **Úložiště `tombstones`**, do kterého zapisuje jen trvalé smazání řádku, který server už viděl (má `rev`); řádek, který nebyl nikdy odeslán, nezanechá nic.
  Trvalé smazání poznámky nebo štítku zapíše jeden tombstone a server s ním odstraní i jeho vazby; přesun do koše je aktualizace `state` a synchronizuje se jako běžná úprava.
- **Přílohy nemají `rev`.** Metadata se vezou na revizi vlastnící poznámky; bajty se zapisují jednou podle id, takže jejich jediným stavem synchronizace je, které bloby server má a zda jsou bajty k dispozici lokálně (náhledy se synchronizují hned, plné bajty na vyžádání).
  Jediný přepisovač, uložení Excalidraw, vytvoří nové id přílohy a přesměruje na něj tělo poznámky.
- **Kurzor a identita účtu žijí v `meta`**: neprůhledná URL kurzoru, sekvence účtu při posledním stažení, čas poslední synchronizace a id připojeného účtu (díky kterému lze vynutit vymazání při odhlášení).

## Testování vrstvy

Testy datové vrstvy běží ve Vitestu proti `fake-indexeddb`.
Každá migrace má vlastní test na jednorázové databázi (`lifecycle.migration.test.ts`, `sync.migration.test.ts` v `src/data/dexie/`), protože konstruktor `NotesDB` přijímá název databáze.
Cesta Blobu tam a zpět běží v prostředí `node`, protože jsdom čte uložený Blob zpět jako prostý objekt.
