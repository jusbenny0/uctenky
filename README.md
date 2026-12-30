# Účtenky

Appka na rozpočítání účtenky mezi kamarády. Vyfotíte účtenku, Gemini z ní přečte položky a ceny a vy u každé položky klepnete, kdo ji měl. Appka spočítá, kolik kdo platí, a každému pošlete obrázek s částkou, číslem účtu a QR Platbou, nebo odkaz na platbu.

Vyzkoušet: https://uctenky.bmq.cz (bez klíče funguje ukázkový nákup)

![Účtenky na mobilu a desktopu](docs/screenshot.png)

## Spuštění

```bash
git clone https://github.com/jusbenny0/uctenky.git
cd uctenky
npm install
cp .env.example .env.local   # doplňte GEMINI_API_KEY, nebo ho zadejte až v appce
npm run dev                  # http://localhost:3000
```

Vlastní Gemini klíč zadaný v appce se ukládá jen ve vašem prohlížeči (localStorage); server ho jen přepošle Gemini, neukládá ho ani neloguje.

Číslo účtu se ukládá také jen v prohlížeči. V odkazu na platbu jsou údaje za `#`, takže se na server neposílají. Appka peníze neposílá a neověřuje, jestli platba přišla.

U účtenky v cizí měně se částky přepočítají na koruny denním kurzem ČNB, který jde ručně přepsat. Kurz stahuje server, prohlížeč mu neposílá nic z účtenky.

`npm test` ověří dělení na haléře, kurz, kontrolu čísla účtu, text QR Platby a platební odkaz.

Next.js 16, React 19, Tailwind 4, Gemini 2.5 Flash.
