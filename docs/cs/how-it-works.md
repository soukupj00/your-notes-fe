# Jak to funguje

YourNotes je aplikace na poznámky pro váš telefon, tablet i počítač.
Otevřete ji ve webovém prohlížeči a odtud ji nainstalujete, takže dostane vlastní ikonu a okno jako každá jiná aplikace.
Tato stránka vysvětluje, kde jsou vaše poznámky uložené, co přidává server doma, kdo co vidí a co se stane, když se něco pokazí.
Co všechno se dá dělat v samotné aplikaci, popisuje [Používání aplikace](./using-the-app.md).

## Vaše poznámky žijí na vašem zařízení

Poznámka je jedna věc, kterou v aplikaci napíšete: pár slov, seznam úkolů, kresba, fotka nebo nahrávka.
Zařízení je jeden telefon, tablet nebo počítač s nainstalovanou aplikací.

Vše, co napíšete, se nejdřív uloží na tomto zařízení, do vlastního úložiště prohlížeče.
Aplikace se proto otevře hned, funguje bez připojení k internetu a je úplná i bez serveru.
Když editor ukáže „Uloženo“, znamená to uloženo na tomto zařízení.
Když synchronizujete se serverem, ukáže místo toho ikona mraku, jestli poznámka dorazila i na server.

Když poprvé uložíte poznámku, aplikace požádá prohlížeč, aby její úložiště zachoval, i když dochází místo.
V Nastavení, v části „Synchronizace a záloha“ (na zařízení bez účtu „Záloha a úložiště“), pod „Toto zařízení“, uvidíte, zda prohlížeč souhlasil.
Pokud ne, prohlížeč může na zaplněném telefonu úložiště aplikace vymazat, proto si udržujte zálohu (viz [Zálohy](#zalohy)).

## Server doma

Sama o sobě aplikace uchovává vaše poznámky na jednom zařízení.
Abyste měli stejné poznámky v telefonu i v notebooku, musí někdo ve vaší domácnosti provozovat server YourNotes.
Server je program, který běží pořád na jednom počítači doma, třeba na Raspberry Pi, starém notebooku nebo domácím úložišti.
Drží hlavní kopii vašich poznámek, předává každou změnu vašim dalším zařízením a poskytuje i samotnou aplikaci.

Aplikaci otevřete a nainstalujete z adresy svého serveru, a podle ní aplikace pozná, se kterým serverem se má synchronizovat.
[Získat aplikaci](./get-the-app.md) vysvětluje, proč na té adrese záleží.

Web serveru má [rychlý start](https://soukupj00.github.io/your-notes-be/cs/quick-start) i [úplný návod k nastavení](https://soukupj00.github.io/your-notes-be/cs/setup), obojí psané pro lidi, kteří nejsou programátoři.

## Lidé a zařízení

Každý člověk v domácnosti má vlastní účet: uživatelské jméno a heslo na vašem serveru.
V aplikaci nikdo nevidí poznámky nikoho jiného.

- **Vlastník** je první člověk, který se přihlásí, tedy účet, který se o server stará.
  Jen vlastník může zvát další lidi.
- **Člen** je kdokoli, koho vlastník pozval.
  Když člen zapomene heslo, vlastník mu může dát nové tlačítkem „Nastavit nové heslo“ v části Členové na stránce Účet.
  Jeho zařízení zůstanou přihlášená.
  Heslo samotného vlastníka se obnovuje přímo na serveru, jak vysvětluje [Péče o server](https://soukupj00.github.io/your-notes-be/cs/look-after#zapomenute-heslo-vlastnika).
- **Párovací odkaz** je jednorázový odkaz zobrazený jako QR kód, který přihlásí zařízení bez psaní hesla.
  Když server poprvé startuje, ukáže jeden pro vlastníka.
  Potom ho ukazuje přihlášené zařízení pro vaše další zařízení a vlastník, když zve člena.
  Odkazy, které ukazuje aplikace, jdou použít jen jednou a platí deset minut.

To vše spravujete na stránce Účet.
Dostanete se na ni z karty nahoře v Nastavení, která ukazuje vaši iniciálu, uživatelské jméno a „Vlastník“ nebo „Člen“.
Najdete tam svá zařízení, poznámky, které sdílíte, a pokud jste vlastník, i seznam členů.

**Ztracený telefon** můžete odhlásit z kteréhokoli jiného zařízení: na stránce Účet, v části Zařízení, klepněte vedle něj na „Odebrat“.
Pak se už nemůže synchronizovat a nic jiného se nezmění.
Poznámky, které na tom telefonu už jsou, na něm zůstanou, takže je chrání zámek obrazovky telefonu.

## Synchronizace

Synchronizace znamená, že se vaše zařízení přes server navzájem udržují aktuální.
Změňte poznámku v telefonu a za pár sekund je stejná změna i v notebooku.

```mermaid
sequenceDiagram
    participant P as Váš telefon
    participant S as Server doma
    participant L as Váš notebook
    P->>S: Moje změněná poznámka
    S-->>L: Něco se změnilo
    L->>S: Co se změnilo?
    S-->>L: Nová verze
```

Probíhá sama, nic se nemačká: když otevřete aplikaci, chvíli poté, co přestanete psát, a kdykoli server oznámí, že se něco změnilo na jiném zařízení.

Nastavení v části „Synchronizace a záloha“ ukazuje, kdy proběhla poslední synchronizace, a má tlačítko „Synchronizovat“.

## Přílohy na vašich dalších zařízeních

Příloha je fotka, hlasová nahrávka, video, kresba nebo soubor uvnitř poznámky.
Aby se šetřilo místo, zařízení nestahuje každou přílohu, která vznikla jinde.
Ve výchozím stavu dostane od každé malý náhled, který stačí k zobrazení poznámky.
Celý soubor se stáhne, až poznámku otevřete a klepnete u přílohy na tlačítko stažení.

Do té doby u nestažené přílohy stojí „Zatím není v tomto zařízení“ a offline ji otevřít nejde.
Chcete-li mít na zařízení všechny přílohy, zapněte v Nastavení, v části „Synchronizace a záloha“, volbu „Uchovávat všechny přílohy“.
Zabere to víc místa.

## Když jste offline

Bez internetu, nebo mimo domov, když je server dostupný jen doma, aplikace funguje jako obvykle.
Nové a změněné poznámky čekají na zařízení.
Nastavení pak v části „Synchronizace a záloha“ ukazuje „Offline. Změny čekají v tomto zařízení.“ a kolik změn čeká.
Jakmile se zařízení znovu spojí se serverem, odešle, co čekalo, a stáhne, co se mezitím změnilo jinde.
Jediné, co offline nejde, je otevřít přílohu, která v tomto zařízení ještě není (viz výše).

## Když se stejná poznámka změnila na dvou místech

Občas se stejná poznámka změní na dvou zařízeních dřív, než se stihla synchronizovat, třeba na telefonu bez signálu a na notebooku doma.
Aplikace nikdy žádnou z verzí nezahodí.
Verze, která dorazila na server jako první, zůstane poznámkou.
Druhá se stane novou poznámkou vedle ní, konfliktní kopií, s názvem, který říká, odkud přišla, například „Groceries (conflict from Pixel 8, 2026-09-28)“, a se štítkem „Conflicts“.
Zpráva oznámí „1 konflikt uložen jako kopie“ a „Zobrazit“ otevře ten štítek.

Abyste to vyřešili, přečtěte si obě, zkopírujte do jedné z nich, co chcete zachovat, a druhou smažte.

## Kdo co vidí

- **Bez serveru** vaše poznámky nikdy neopustí zařízení.
- **Se serverem** jdou na váš server a na vaše další zařízení a nikam jinam.
  Nic se neposílá na počítače žádné firmy, ledaže ten, kdo server provozuje, zvolil ukládání souborů v online úložišti nebo poznámek v databázi někoho jiného, jak vysvětluje [web serveru](https://soukupj00.github.io/your-notes-be/cs/setup-backends).
- **Kdo provozuje server, může číst, co na něm je.**
  Poznámky nejsou na serveru šifrované, takže v domácnosti ho provozujte sami, nebo ho nechte provozovat někoho, komu důvěřujete.
  Poznámky člena jsou v aplikaci oddělené od vašich, ale před tím, kdo server provozuje, skryté nejsou.
- **Odkaz pro sdílení** je odkaz na jednu poznámku jen ke čtení.
  Otevře ho kdokoli, kdo se dostane k vašemu serveru, přihlášený i nepřihlášený.

Kdo se k vašemu serveru dostane, záleží na tom, jak byl nastaven:

| Jak se k serveru přistupuje | Kdo se k němu dostane |
|---|---|
| Tailscale, soukromá síť mezi vašimi vlastními zařízeními | Jen zařízení přihlášená k vašemu účtu Tailscale a kdokoli, s kým tam ten počítač sdílíte |
| Vlastní doména, například notes.example.com | Kdokoli na internetu se dostane na přihlašovací stránku a otevře odkaz pro sdílení |
| Jen doma | Kdokoli ve vaší domácí síti |

## Zálohy

**Na zařízení:** v Nastavení má část „Synchronizace a záloha“ (na zařízení bez účtu „Záloha a úložiště“) volbu „Exportovat zálohu“.
Ta uloží soubor `.zip` se všemi poznámkami, štítky a přílohami.
Uchovávejte ho jinde než na zařízení, například na USB disku nebo ve složce, kterou už zálohujete.

„Importovat zálohu“ vrátí soubor `.zip` zpět.
Poznámky, štítky a přílohy ze zálohy přidá k tomu, co na zařízení je, a nic nesmaže.
Poznámku, která na zařízení už je, nahradí její verze ze zálohy, proto vám import nejdřív nabídne uložit zálohu současného stavu, pokud na zařízení zatím něco je.
S účtem se vše, co import přinese, poté synchronizuje na server jako každá jiná změna.
Vaše volby v Nastavení, jako motiv, jazyk nebo tlačítka editoru, patří k zařízení a v záloze nejsou.

**Na serveru:** jeden příkaz zkopíruje do složky vše, co server drží: všechny účty, poznámky, štítky, přílohy a odkazy pro sdílení.
To je něco jiného než záloha z aplikace, která obsahuje poznámky jednoho účtu, vytvořené na jednom zařízení.
Když se počítač se serverem porouchá, záloha serveru vrátí všechno zpět a vaše zařízení se s ním znovu synchronizují.
Opatrujte ji stejně pečlivě jako samotný počítač.
[Péče o server](https://soukupj00.github.io/your-notes-be/cs/look-after#zalohovani) ukazuje, jak zálohu vytvořit a jak ji nechat vytvářet každou noc.

## Soukromí

- **Nic nejde nikomu dalšímu.**
  Aplikace otevřená z vašeho vlastního serveru neposílá žádný požadavek žádné firmě: žádné reklamy, žádná analytika, a dokonce i písma jsou její součástí.
- **Odhlášení vymaže kopii na zařízení.**
  „Odhlásit se“ najdete na stránce Účet.
  Vaše poznámky zůstanou na serveru a vrátí se, až se znovu přihlásíte.
  Pokud některé změny ještě nedorazily na server, aplikace se zastaví a nabídne nejdřív synchronizovat nebo uložit zálohu.
- **Na nepřihlášeném zařízení vše smaže „Smazat všechna data“.**
  Najdete ho dole v části „Záloha a úložiště“ a smaže všechny poznámky, štítky a přílohy i vaše volby v Nastavení, takže aplikace začne znovu jako po nové instalaci.
  Nejdřív nabídne uložit zálohu poznámek.
  Pokud jsou v zařízení ještě poznámky účtu, upozorní, že změny, které se nedostaly na server, budou ztraceny.
  Přihlášené zařízení vymažete odhlášením.
- **Připomenutí jde do vašeho kalendáře.**
  Nese název poznámky a odkaz zpět na ni, nikdy zbytek poznámky; poznámka bez názvu propůjčí jako název svých prvních pár slov.
  Viz [Používání aplikace](./using-the-app.md#pripomenuti).
