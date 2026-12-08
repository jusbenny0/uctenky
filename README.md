# Účtenky

Aplikace na rozpočítání společného nákupu nebo účtu z restaurace: vyfotíte účtenku, AI z ní přečte položky a ceny, vy je rozdělíte mezi lidi.

![Účtenky na mobilu a desktopu](docs/screenshot.png)

## Jak to funguje

1. Vyfotíte účtenku mobilem nebo nahrajete obrázek. Gemini vision model přečte položky, ceny, celkovou částku, obchod a datum a vrátí je jako strukturovaná data.
2. Zadáte, kolik lidí se podílí na platbě, a dáte jim jména.
3. Klepnutím přiřadíte každou položku jedné nebo více osobám. Položka přiřazená více lidem se rozdělí rovným dílem.
4. Přehled ukáže, kolik má kdo zaplatit, a porovná součet přiřazených položek s celkovou částkou na účtence. Výsledek se dá odeslat přes Web Share API (na mobilu) nebo zkopírovat do schránky.

Bez API klíče je k dispozici ukázkový nákup, na kterém si lze celý postup vyzkoušet.

## Technicky zajímavé

- Vision model je volán s `responseMimeType: "application/json"`, odpověď se dál sanitizuje a validuje (čištění markdown bločků, kontrola typů, dopočet součtu z položek jako záloha).
- Analýza zkouší více modelů v pořadí (konfigurovatelný `GEMINI_MODEL`, pak záložní modely), takže výpadek nebo nedostupnost jednoho modelu neshodí celou analýzu.
- Dva způsoby API klíče: server (`GEMINI_API_KEY` v `.env.local`) nebo BYOK, kdy si uživatel uloží vlastní klíč v `localStorage` prohlížeče a aplikace ho posílá hlavičkou `x-gemini-api-key` pouze na vlastní endpoint `/api/analyze-receipt`.
- Rozdělení sdílených položek rovným dílem a kontrola, že součet přiřazeného odpovídá částce na účtence (s tolerancí na zaokrouhlení).
- Mobile first: tlačítko pro fotoaparát používá `capture="environment"`, sdílení výsledku přes Web Share API s fallbackem na schránku.
- Zabezpečení endpointu (limit velikosti obrázku, allowlist typů, vyžadovaný klíč) je popsáno v [docs/SECURITY.md](docs/SECURITY.md), vizuální směr v [docs/DESIGN.md](docs/DESIGN.md).

## Stack

- Next.js 16.3 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS v4
- @google/generative-ai (Gemini 2.5 Flash, vision)
- lucide-react (ikony)

## Jak spustit

```bash
git clone https://github.com/jusbenny0/uctenky.git
cd uctenky
npm install
cp .env.example .env.local
```

Do `.env.local` doplňte `GEMINI_API_KEY` (klíč zdarma na [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)). Klíč jde zadat i přímo v aplikaci přes ikonu klíče, bez zásahu do serveru. Bez klíče lze vyzkoušet ukázkový nákup.

```bash
npm run dev
```

Otevřít [http://localhost:3000](http://localhost:3000).

Produkční build:

```bash
npm run build && npm start
```

## Struktura projektu

```
src/
  app/
    page.tsx                     hlavní stránka, kroky toku
    api/analyze-receipt/route.ts endpoint pro čtení účtenky Gemini modelem
  components/
    ReceiptUploader.tsx          nahrání/vyfocení účtenky, ukázkový nákup
    PeopleManager.tsx            správa lidí
    ItemAssigner.tsx             přiřazování položek lidem
    BillOverview.tsx             přehled, kontrola součtu, sdílení
    StepIndicator.tsx            indikátor kroků
  types/receipt.ts               typy (ReceiptData, ReceiptItem, Person, ...)
  lib/utils.ts                   formátování měny, barvy osob
```

## Omezení

- Přesnost čtení účtenky závisí na kvalitě fotky (ostrost, osvětlení, zalomený papír).
- Endpoint nemá rate limit.
- Stav aplikace se nikam neukládá, při obnovení stránky se nákup ztratí.
- Jedna účtenka počítá s jednou měnou.
