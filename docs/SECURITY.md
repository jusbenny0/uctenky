# Bezpečnostní kontrola: /api/analyze-receipt

## Co se kontrolovalo

- Klient (`ReceiptUploader.tsx`) posílá volitelný BYOK klíč v hlavičce
  `x-gemini-api-key`. Klíč je záměrně uložen v `localStorage` prohlížeče a
  odesílá se jen na vlastní endpoint `/api/analyze-receipt`, nikdy přímo
  Googlu z prohlížeče.
- Serverový klíč (`GEMINI_API_KEY`) žije jen v `.env.local`, který je v
  `.gitignore`.
- Git historie byla prohledána (grep na prefix `AIza`) a žádný klíč v ní
  není.
- Endpoint neměl limit velikosti vstupu, nekontroloval typ souboru na
  serveru, přijímal libovolný JSON s base64 obrázkem a vracel klientovi
  surovou chybovou zprávu ze SDK. Chybějící klíč vracel 500.

## Co se opravilo

- Limit velikosti souboru 8 MB: kontrola `Content-Length` před čtením
  `formData`, a následně reálné `file.size` po načtení. Nad limit vrací
  413 s českou hláškou.
- JSON větev (libovolný base64 bez limitu) byla odstraněna. Grepem
  ověřeno, že ji v `src/` nic nevolá, klient používá jen
  `multipart/form-data`.
- Allowlist MIME typů: `image/jpeg`, `image/png`, `image/webp`,
  `image/heic`, `image/heif`. Jiný typ vrací 415.
- Chybějící klíč (ani hlavička, ani env) vrací 401 s
  `{ success:false, code:'missing_key', error:'...' }`, aby klient mohl
  otevřít dialog pro zadání klíče.
- Hlavička klíče se ořízne a kontroluje se délka, max 200 znaků, jinak 400.
- Chyba z Gemini SDK se uživateli vrací jako obecná česká hláška (502),
  detail jde jen do `console.error`. Klíč se nikdy neloguje.
- Výstupní tvar `{ success, data }` a typy z `src/types/receipt.ts`
  zůstaly beze změny.

## Co zůstává otevřené

- Doporučení: ve veřejném nasazení s `GEMINI_API_KEY` v env zvážit, zda
  nemá smysl spoléhat jen na BYOK klíč od uživatele (rate limit níže
  zpomalí zneužití, ale nevylučuje ho úplně).

## Rate limit (Z5, docs/PLAN-2026-12-09.md)

- `/api/analyze-receipt` má v paměti procesu (`src/lib/rate-limit.ts`)
  limit 30 POST požadavků na klíč za 10minutové okno. Nad limit vrací
  429 s hlavičkou `Retry-After` a českou hláškou s počtem minut do
  dalšího pokusu; klient tuto hlášku zobrazí.
- Klíč limitu je `cf-connecting-ip`; když hlavička chybí, použije se
  první hop z `x-forwarded-for`; jinak `"unknown"` (společný limit pro
  všechny klienty bez obou hlaviček).
- **Předpoklad**: origin běží za Traefikem v privátní síti bez
  veřejné IP adresy, takže `cf-connecting-ip` a `x-forwarded-for` sem
  přichází jen přes Cloudflare tunel. Podvržení těchto hlaviček je tedy
  možné jen útokem z LAN nebo Tailscale sítě, ne z veřejného internetu.
  Hlavička `cf-ray` jako doplňková kontrola nebyla použita, protože ji
  lze podvrhnout stejně snadno jako `cf-connecting-ip` a nic nepřidává.
- Mapa klíčů se při každém zápisu čistí od prošlých oken a má strop
  5000 klíčů (při naplnění se zahodí nejstarší záznam), aby neutekla
  paměť.
- Route má `export const runtime = "nodejs"`, aby in-memory mapa žila
  v jednom Node procesu. Dokploy nasazení běží jako 1 replika
  (`next start`), takže to funguje; restart serveru limit vynuluje, což
  je přijatý kompromis. Na více replik by toto řešení nefungovalo
  (potřeboval by sdílený store, např. Redis).
- Limit je nastaven na reálné použití party u stolu (1 až 5 fotek),
  ne na ochranu proti cílenému útoku; CGNAT mobilních operátorů může
  sdílet IP mezi víc lidmi, proto je okno spíš benevolentní.

## Číslo účtu a platební odkaz

- Číslo účtu a jméno žijí jen v `localStorage` (`uctenky:ucet:v1`). Nejdou
  do žádného požadavku ani do konzole. V Nastavení je jde smazat.
- Odkaz na platbu je `/platba#1.<base64url>`. Část za `#` prohlížeč na server
  neposílá. Není to šifrování: kdo má odkaz, údaje si přečte.
- Odkaz může sestavit kdokoli. `decodePayment` proto znovu ověří IBAN, částku,
  typy a délky, odstraní řídicí a směrové znaky a hotový text QR z odkazu nikdy
  nepřebírá, skládá ho z ověřených hodnot. React vše vypisuje jako text.
- Stránka má `noindex` (meta i hlavička) a `Referrer-Policy: no-referrer`.
- QR i obrázky vznikají v prohlížeči (`uqr`, licence MIT), z cizích serverů se
  nic nenačítá.

## Účtenka v odkazu
Odkaz `/#u=1.…` nese účtenku za `#`, na server nejde. Obsah může napsat kdokoli, proto ho
`src/lib/receipt-link.mjs` celý ověřuje a vypisuje se jen jako text. Rozdělanou účtenku nepřepíše
bez potvrzení a číslo účtu v prohlížeči nemění.

## Kurz cizí měny
`GET /api/kurz` nemá žádný vstup: vrátí denní kurzy ČNB a prohlížeč si měnu vybere sám. Server volá
jedinou pevnou adresu, bez přesměrování a s limitem 4 s. Lístek čte `src/lib/cnb.mjs` přísně, jeden
nečekaný řádek zahodí celou odpověď. V paměti ho drží 3 hodiny, při výpadku nejvýš den a znovu to
zkouší nejdřív za minutu, takže ani mnoho požadavků ČNB nezahltí.
