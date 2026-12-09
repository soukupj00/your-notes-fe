# 0029 - Editor ukazuje stav synchronizace otevřené poznámky

- Stav: přijato
- Datum: 2026-12-09

## Kontext

Záhlaví editoru ukazovalo jen to, že se koncept zapsal na tomto zařízení, a jako ikonu mělo šipky synchronizace.
Lidé je četli jako tlačítko synchronizace, které nic nedělá, a pořád nepoznali, jestli poznámka, kterou píšou, už dorazila na server.
Dřívější pravidlo ty dvě věci záměrně oddělovalo: „Uloženo“ znamenalo uloženo lokálně a stav synchronizace byl jen v Nastavení, jako jeden počet toho, co se dluží.
Ten počet se týká celého zařízení, takže na otázku „je tahle poznámka synchronizovaná“ neodpoví, a jestli se dluží jeden řádek, bylo soukromou věcí úložiště.

## Rozhodnutí

**Záhlaví editoru ukazuje stav synchronizace otevřené poznámky a formuluje ho tak, aby uloženo na tomto zařízení zůstalo samostatným tvrzením.**

| Stav | Zobrazí se | Popisek |
|---|---|---|
| Od otevření poznámky se nic neuložilo | nic | - |
| Zařízení nesynchronizuje | „Uloženo“, které zmizí | Uloženo v tomto zařízení |
| Synchronizace zapnutá, poznámka se ještě dluží | mrak se šipkou nahoru | Uloženo v tomto zařízení, synchronizuje se |
| Synchronizace zapnutá, poznámka se nedluží | mrak s fajfkou | Uloženo a synchronizováno |
| Synchronizace zapnutá, server neodpovídá | přeškrtnutý mrak | Uloženo v tomto zařízení, synchronizace proběhne později |

- Úložiště odpovídá živě na `notes.owed(id)`: dluží se ještě řádek poznámky, některé její propojení se štítkem nebo bajty jejích příloh.
  Příloha, kterou server odmítl kvůli velikosti, poznámku dlužnou nedrží, protože ji nic znovu nezkusí.
- Stav synchronizace zůstává soukromou věcí úložiště až na tuto odpověď: revize ani příznak změny úložiště neopouštějí.
- Záhlaví jen pozoruje: otevřená poznámka dál nikdy nenačítá svůj obsah z úložiště znovu.
- Po každém uložení se editor znovu zeptá, jestli se poznámka dluží, a věří jen nové odpovědi, takže odpověď z doby před uložením nikdy neukáže „synchronizováno“.
- Je to stav, ne tlačítko: ruční synchronizace zůstává v Nastavení.
- Bez synchronizace je to slovo, ne fajfka, protože samotná fajfka vedle zavíracího X se četla jako „potvrdit“, jako by X zahazovalo.

## Zvažované možnosti

- **Odvodit ho z počtu toho, co se dluží za celé zařízení.**
  Zamítnuto: kterákoli jiná dlužná poznámka by tuto držela na „synchronizuje se“ a bajty příloh v tom počtu nejsou, takže „synchronizováno“ by mohlo přijít dřív než obrázek.
- **Formulovat stavy za celé zařízení** („Všechny změny synchronizovány“).
  Zamítnuto: v editoru se lidé ptají na poznámku, kterou mají před sebou.

## Důsledky

- `LocalStore` má o jedno živé čtení víc, na které odpovídá každá implementace a které kontroluje sdílený kontrakt.
- Relace se na zařízení neukládá, takže aplikace otevřená, když je server nedostupný, ještě nesynchronizuje a ukazuje „Uloženo“; přeškrtnutý mrak se objeví jen tehdy, když server přestane odpovídat po přihlášení.
