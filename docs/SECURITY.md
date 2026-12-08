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

- Endpoint nemá žádný rate limit (ani per IP, ani per klíč).
- Při veřejném nasazení s nastaveným `GEMINI_API_KEY` v env je endpoint
  otevřenou proxy na cizí Gemini kvótu pro kohokoliv, kdo zná URL,
  protože bez hlavičky se použije serverový klíč.
- Doporučení: doplnit rate limiting (např. IP nebo session), nebo ve
  veřejném nasazení `GEMINI_API_KEY` v env vůbec nenastavovat a spoléhat
  jen na BYOK klíč od uživatele.
