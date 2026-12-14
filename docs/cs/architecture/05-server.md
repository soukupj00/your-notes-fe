# Server

Server žije ve vlastním repozitáři, [your-notes-be](https://github.com/soukupj00/your-notes-be), a má [vlastní web](https://soukupj00.github.io/your-notes-be/cs/) s návodem k nastavení a popisem svého vnitřku.
O jeho podobě se rozhodlo zde, protože omezuje kód tohoto repozitáře: [ADR 0018](../adr/0018-the-server-serves-the-pwa.md), synchronizační server servíruje PWA.
Tato stránka popisuje, co o něm potřebuje vědět aplikace.

## Jeden origin

Server servíruje sestavenou aplikaci ze svého vlastního originu, takže neexistuje obrazovka „zadejte adresu svého serveru“: aplikace je vždy už u svého serveru.
Důvody uvádí ADR 0018: adresa v lokální síti není zabezpečený kontext, cookies mezi různými originy vyžadují `SameSite=None; Secure` a odhlášení ztraceného telefonu vyžaduje relace na straně serveru.
Co z toho plyne pro aplikaci:

- **Autentizaci zajišťuje session cookie s `HttpOnly` a `SameSite=Lax`**, jedna relace na zařízení.
  JavaScript na ni nikdy nesáhne; na otázku „jsem přihlášený“ se odpovídá jedním dotazem na server při startu.
  Cookie se veze i na `EventSource` proudu signálů, který hlavičku `Authorization` poslat neumí.
- **Dva servery jsou dva originy**, tedy dvě instalace se dvěma oddělenými lokálními úložišti, což je žádoucí izolace.
- **TLS má na starosti Caddy**, ve třech zdokumentovaných režimech: Tailscale (doporučená cesta: důvěryhodný certifikát bez domény), vlastní doména s veřejným certifikátem přes HTTP-01 a interní certifikační autorita Caddy pro síť bez internetu.
  Aplikace nikdy neví, který režim běží; `http://localhost` zůstává plnohodnotnou cestou pro server na stejném počítači.
- **Stack v compose spouští dvě služby**, server a Caddy před ním.
  Volitelné profily přidávají PostgreSQL místo SQLite a bucket kompatibilní s S3 pro bajty příloh.

## Účty

- **Vlastníka vytváří párovací odkaz**, který server vypíše při prvním spuštění; kdo ho otevře, stane se vlastníkem ([ADR 0001 serveru](https://soukupj00.github.io/your-notes-be/cs/adr/0001-the-owner-is-created-by-a-printed-pairing-link)).
  Stejné jednorázové odkazy přidávají zařízení k účtu a nesou pozvánku pro nového člena.
- **Účty jsou soukromá sila**: žádná poznámka nepřechází mezi účty; dva lidé sdílejí stroj, ne své poznámky.
- **Nikde žádný e-mail**, a tedy ani samoobslužný reset hesla: vlastník resetuje heslo člena v Nastavení a své vlastní heslo resetuje jedním příkazem proti kontejneru.
- **Synchronizace je volitelná**: aplikace je úplná i zcela bez účtu.
  Přihlášení převezme poznámky zařízení a odhlášení je smaže ([synchronizace pro vývojáře](../developers/sync.md#ucty-a-lokalni-uloziste)).

## Styl API: REST s HAL

- Odpovědi jsou `application/hal+json` a aplikace sleduje odkazy, místo aby skládala URL; takovým odkazem je i kurzor synchronizace ([Synchronizace](./04-sync.md#kurzor)).
- **Kontrakt komunikace vlastní server** a sem ho jako jeden soubor, `src/contract/index.ts`, kopíruje `pnpm contract:pull`.
  Každá odpověď se na hranici parsuje jeho schématy Zod, takže změna na serveru, která aplikaci rozbije, selže hlasitě.
- Push hlásí jeden výsledek na řádek; živá aktualizace je proud signálů přes Server-Sent Events ([Synchronizace](./04-sync.md#ziva-aktualizace-a-dohnani-zmen)).

## Co tento repozitář drží pro spojení

- `AccountProvider`: přihlášenou relaci a aktuální zařízení, bez tokenu k držení a bez URL ke konfiguraci.
- `SyncProvider`, který spouští a zastavuje synchronizační smyčku, dokud je přihlášen účet; síťová logika zůstává mimo komponenty.
- Klient HAL (`src/data/http/`), který implementuje `Remote` a `AccountService`.
- Nastavení: přihlášení na úvodní stránce Nastavení; stránka Účet s odhlášením, párovacími odkazy, seznamem zařízení, sdílenými poznámkami a pro vlastníka členy a pozvánkami; datová stránka se stavem synchronizace, úložištěm a zálohou.
- `/pair`, kde párovací odkaz přihlásí zařízení, a `/share/$token`, stránka odkazu pro sdílení jen pro čtení.
- Container image aplikace ([ADR 0006](../adr/0006-ci-cd-and-container-image-distribution.md)), ze kterého se staví image serveru, aby převzal sestavenou aplikaci.

## Bezpečnostní postoj

- **Content Security Policy** přidává sestavení do dokumentu aplikace jako `<meta>`; politika i její zdroje jsou ve `vite.config.ts`.
  Její výjimky z tohoto originu: inline styly pro barvy a písma v těle poznámky a pro KaTeX; `'wasm-unsafe-eval'` a `'unsafe-eval'` pro pica a podmnožiny písem Excalidraw; workery z `blob:` pro fflate a pica; obrázky a média z `blob:` a `data:` pro místní soubory; písma z `data:`, která vkládá exportovaná kresba.
- **Stránka odkazu pro sdílení vykresluje tělo poznámky, které napsal někdo cizí.**
  DOMPurify ho rozparsuje jednou a vrátí uzly; každá příloha se znovu sestaví z vlastního seznamu poznámky a uzly se připojí tak, jak jsou (`src/components/share/sharedBody.ts`).
  Značkování se nikdy znovu neserializuje a neparsuje, protože právě takový oběh je místem, kudy mutační XSS projde přes sanitizér.
- **End-to-end šifrování je mimo rozsah.**
  Lokální úložiště zařízení i záloha by tak jako tak zůstaly v otevřené podobě a bez e-mailu a bez resetu by zapomenuté heslo znamenalo ztrátu všeho.
  Návod k nastavení to říká přímo: kdo provozuje server, může číst databázi.
