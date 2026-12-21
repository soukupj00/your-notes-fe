# 0028 - Ovládací prvky pro klávesnici si vyslouží hardwarová klávesa

- Stav: přijato, doplňuje [ADR 0016](./0016-width-decides-layout-pointer-decides-affordances.md); doplněno 2026-12-21 (jen hlavní ukazatel, nikdy `any-pointer`)
- Datum: 2026-10-25

## Kontext

ADR 0016 nabízí nápovědy klávesnice jen přesnému ukazateli, protože telefon nemá klávesy, které by šlo stisknout.
Dotykový tablet v pouzdře s klávesnicí je případ, který mu uniká: jeho hlavní ukazatel je hrubý, takže nedostal odznaky zkratek, klávesu pro novou poznámku ani stránku Klávesové zkratky, i když má všechny klávesy, které má notebook.
Žádný media query klávesnici neohlásí, takže ji zastupoval ukazatel.

## Rozhodnutí

**Ovládací prvky pro klávesnici se nabízejí, když je přesný hlavní ukazatel, nebo jakmile se v této relaci stiskne hardwarová klávesa.**

- Hlavní ukazatel (`pointer: fine`), nikdy kterýkoli: viz zamítnuté `any-pointer: fine` níže.
- Odpovídá na to `useKeyboardAffordances`; co se počítá, rozhoduje `isHardwareKey` (`lib/hardware-key.ts`).
- Klávesa se počítá, když mohla přijít jen z hardwarové klávesnice: tisknutelná klávesa, šipka, Tab nebo Escape mimo pole, nebo jakákoli klávesa s drženým Ctrl, Cmd nebo Alt.
  Klávesa napsaná do pole se sama nepočítá nikdy, protože tam píše i softwarová klávesnice; nepočítá se ani nedůvěryhodná událost, skládání v IME ani androidí `Unidentified`/229.
- Co bylo viděno, se drží v `sessionStorage`: obnovení stránky ve stejné kartě to zachová, nová karta nebo nové spuštění, kdy může být klávesnice odpojená, začíná bez toho.
- Klávesa pro novou poznámku se ptá až při stisku, takže první N ovládací prvky zapne a zároveň otevře poznámku.
  WCAG 2.1.4 platí dál: stránka Klávesové zkratky, kde se klávesa vypíná, se objeví se stejným stiskem.
- Klávesnici následují: odznaky zkratek, nápovědy v tooltipech, klávesa pro novou poznámku, stránka Klávesové zkratky a zaměření nadpisu existující poznámky při otevření.
  Co rozhoduje ukazatel, zůstává u ukazatele: Soubor místo Fotoaparátu v rychlém zápisu a šířková třída lišty editoru.

## Zvažované možnosti

- **Uložit viděnou klávesu natrvalo (`localStorage`).**
  Zamítnuto: tablet bez pouzdra by ukazoval nápovědy ke klávesám, které už nemá, dokud by je něco nevynulovalo.
- **Zapnout při jakémkoli stisku klávesy.**
  Zamítnuto: softwarová klávesnice iPadu posílá do pole skutečné klávesy, takže hledání by zapnulo nápovědy na zařízení bez klávesnice.

- **Kterýkoli ukazatel, ne jen hlavní (`any-pointer: fine`).**
  Pravidlo od 2026-10-26 do 2026-12-21, aby iPad v pouzdře s trackpadem nebo Surface v režimu tabletu měly nápovědy hned po načtení.
  Zamítnuto: Firefox pro Android na něj odpovídá špatně a dotykový telefon ukazoval odznak Ctrl + K od prvního načtení.
  Změřeno na Samsungu S25: Firefox 162 hlásí `any-pointer: fine` i `any-hover: hover` jako pravdivé, Chrome 159 obojí jako nepravdivé, protože Gecko počítá vestavěný vypnutý touchpad, který Chromium přeskakuje (chyby Mozilly 1556983, 2005506, 2042906).
  Ani jednomu dotazu `any-*` tam nejde věřit a kvůli rozpoznávání prohlížeče nestálo za to zavádět druhé pravidlo.

## Důsledky

- Na čistě dotykovém zařízení se nápovědy objeví po první hardwarové klávese, nikdy dřív.
- Zařízení s hrubým hlavním ukazatelem a připojeným trackpadem nebo myší je dostane také až s první hardwarovou klávesou, ne po načtení.
- Obnovení stránky je zachová, takže stránka Klávesové zkratky otevřená po obnovení se vykreslí; nová karta začíná bez nich až do své první klávesy.
- Šířková třída se nemění: tablet s klávesnicí si nechá úzkou lištu editoru, jejíž 44px pozice odpovídají dotykové obrazovce, ne klávesám.
