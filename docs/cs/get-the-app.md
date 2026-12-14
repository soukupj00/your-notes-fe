# Získat aplikaci

YourNotes není v žádném obchodě s aplikacemi.
Otevřete ji v prohlížeči, ze svého serveru nebo na vyzkoušení i bez něj, a odtud ji nainstalujete, takže dostane vlastní ikonu a okno.
Zařízením se tu myslí jeden telefon, tablet nebo počítač s nainstalovanou aplikací.

## Vyzkoušení bez serveru

YourNotes můžete hned používat na adrese [your-notes-fe.vercel.app](https://your-notes-fe.vercel.app/), bez serveru a bez účtu.
Tuto kopii provozuje Vercel, firma poskytující webový hosting, která posílá soubory aplikace; poznámky, které napíšete, zůstávají ve vašem zařízení.
Na tom jednom zařízení funguje naplno, i offline, a odtud si ji můžete nainstalovat, jak je popsáno níže.
Tato kopie se synchronizovat nemůže, to umí jen aplikace otevřená z vašeho vlastního serveru.
Pokud budete chtít poznámky později přenést, uložte si v Nastavení zálohu a importujte ji do aplikace otevřené z vašeho serveru.

## 1. Otevřete ji ze svého serveru

Aplikace přichází ze serveru YourNotes, který někdo ve vaší domácnosti provozuje doma.
Pokud ho zatím nikdo nenastavil, začněte [rychlým startem](https://soukupj00.github.io/your-notes-be/cs/quick-start) serveru.
[Úplný návod k nastavení](https://soukupj00.github.io/your-notes-be/cs/setup) popisuje i další způsoby, jak ho nastavit.
Obojí je psané pro lidi, kteří nejsou programátoři.

Nejsnazší způsob, jak otevřít aplikaci na novém zařízení, je párovací odkaz: jednorázový odkaz zobrazený jako QR kód, který zařízení zároveň přihlásí.

- **Vaše první zařízení** otevře odkaz, který server vypíše při prvním spuštění.
  Zvolíte si uživatelské jméno a heslo a stanete se vlastníkem, tedy účtem, který se o server stará.
  Návod k nastavení vás tím provede.
- **Každé vaše další zařízení:** na zařízení, které už je přihlášené, otevřete Nastavení ikonou ozubeného kola nahoře.
  Klepnutím na kartu nahoře s vaší iniciálou a uživatelským jménem otevřete stránku Účet a pak klepněte na „Přidat zařízení“.
  Naskenujte zobrazený QR kód fotoaparátem nového zařízení a pak klepněte na „Přihlásit se“.
  U zařízení bez fotoaparátu, třeba notebooku, klepněte místo toho na „Kopírovat odkaz“ a otevřete ten odkaz na druhém zařízení.
- **Někdo další z vaší domácnosti:** vlastník otevře stránku Účet stejným způsobem a klepne na „Pozvat člena“.
  Druhý člověk naskenuje QR kód a zvolí si vlastní uživatelské jméno a heslo.

Párovací odkaz z aplikace jde použít jen jednou a platí deset minut; pokud vyprší, požádejte o nový.
Když nemáte po ruce žádné přihlášené zařízení, můžete se přihlásit i uživatelským jménem a heslem: otevřete aplikaci ze svého serveru, otevřete Nastavení a klepněte na „Přihlásit se“ v kartě nahoře.

Jakmile je aplikace otevřená v prohlížeči, nainstalujte ji.

## 2. Nainstalujte ji

### iPhone a iPad

1. Otevřete aplikaci v **Safari**.
   Ostatní prohlížeče na iPhonu nebo iPadu ji instalují stejně, přes Sdílet.
2. Klepněte na tlačítko Sdílet, čtverec se šipkou nahoru.
   Na novějších iPhonech je v nabídce za třemi tečkami.
3. Sjeďte dolů a klepněte na **Přidat na plochu**, pak na **Přidat**.

YourNotes je teď ikona na vaší ploše.

### Android

1. Otevřete aplikaci v **Chrome**.
2. Klepněte na nabídku, tři tečky vpravo nahoře.
3. Klepněte na **Nainstalovat aplikaci** (na některých telefonech je to **Přidat na plochu**), pak na **Nainstalovat**.

Ve **Firefoxu** otevřete nabídku a klepněte na **Instalovat** (nebo **Přidat na domovskou obrazovku**).

### Počítač

- **Chrome nebo Edge:** klikněte na ikonu instalace na pravém konci adresního řádku, pak na **Nainstalovat**.
  V Chrome je to malá obrazovka se šipkou.
  Když to prohlížeč dovolí, ukazuje první stránka Nastavení také „Nainstalovat YourNotes“ s tlačítkem **Nainstalovat**.
- **Safari na Macu:** zvolte **Soubor**, pak **Přidat do Docku**.
- **Firefox a ostatní prohlížeče:** první stránka Nastavení ukazuje „Váš prohlížeč může instalaci nabízet ve své nabídce.“ s tlačítkem **Návod k instalaci**, které vede na tuto stránku.
  Hledejte v nabídce prohlížeče položku pro instalaci.
  Pokud tam žádná není, nechte YourNotes otevřenou v kartě, kde funguje stejně.

## Proč na adrese záleží

Do aplikace se nezadává žádná adresa serveru.
Aplikace se synchronizuje se serverem, ze kterého byla otevřena, a tak najde vaše poznámky.

Proto YourNotes vždy otevírejte a instalujte z adresy vlastního serveru.
Kopie otevřená z jakékoli jiné adresy je samostatná aplikace s vlastními poznámkami, které se na váš server nikdy nedostanou.

## Když je server mimo dosah

Nainstalovaná aplikace funguje dál, i když je váš server vypnutý nebo mimo dosah, například na telefonu mimo domácí Wi-Fi.
Vaše poznámky jsou v zařízení a vaše změny počkají, až server znovu odpoví.
Jedna výjimka: u fotky, nahrávky nebo souboru přidaných na jiném zařízení tu může být jen náhled, dokud si přílohu nestáhnete, a ke stažení je potřeba server.
[Jak to funguje](./how-it-works.md#prilohy-na-vasich-dalsich-zarizenich) vysvětluje proč.
