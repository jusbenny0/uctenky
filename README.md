# Účtenky

Appka na rozpočítání účtenky mezi kamarády. Vyfotíte účtenku, Gemini z ní přečte položky a ceny a vy u každé položky klepnete, kdo ji měl. Appka spočítá, kolik kdo platí, a výsledek pošlete jako obrázek.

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

Next.js 16, React 19, Tailwind 4, Gemini 2.5 Flash.
