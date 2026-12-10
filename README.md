# Účtenky

Rozpočítání účtenky mezi lidi. Vyfotíte účtenku, Gemini z ní přečte položky a ceny, vy je přiřadíte lidem a appka spočítá, kolik kdo platí.

![Účtenky na mobilu a desktopu](docs/screenshot.png)

## Jak to funguje

1. Vyfotíte účtenku mobilem nebo nahrajete obrázek. Gemini vision model vrátí položky, ceny, celkovou částku, obchod a datum jako strukturovaná data.
2. Zadáte počet lidí a jména (jména jsou nepovinná).
3. U každé položky klepnete, kdo ji měl. Když víc lidí, rozdělí se rovným dílem.
4. Přehled ukáže, kolik kdo platí, a porovná součet přiřazených položek s částkou na účtence. Vyúčtování se dá sdílet jako PNG obrázek (Web Share API na mobilu, jinak se stáhne).

Bez API klíče jde vyzkoušet ukázkový nákup.

## Technické poznámky

- Vision model se volá s `responseMimeType: "application/json"`. Odpověď se čistí od markdown bločků, kontrolují se typy a součet se v případě potřeby dopočítá z položek.
- Analýza zkouší více modelů v pořadí (`GEMINI_MODEL`, pak záložní), takže výpadek jednoho neshodí celou analýzu.
- API klíč je buď na serveru (`GEMINI_API_KEY` v `.env.local`), nebo ho uživatel uloží do `localStorage` a appka ho posílá hlavičkou `x-gemini-api-key` jen na vlastní endpoint `/api/analyze-receipt`.
- Sdílená položka se dělí rovným dílem, součet přiřazeného se kontroluje proti účtence s tolerancí na zaokrouhlení.
- Tlačítko fotky používá `capture="environment"`. Obrázek vyúčtování se kreslí na `<canvas>` v prohlížeči (`src/lib/share-image.ts`).
- Zabezpečení endpointu (limit velikosti obrázku, allowlist typů, vyžadovaný klíč) je v [docs/SECURITY.md](docs/SECURITY.md), vizuální směr v [docs/DESIGN.md](docs/DESIGN.md).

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

Do `.env.local` doplňte `GEMINI_API_KEY` (klíč zdarma na [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)). Klíč jde zadat i v aplikaci přes ikonu klíče. Bez klíče funguje ukázkový nákup.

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
    BillOverview.tsx             přehled, kontrola součtu, sdílení obrázku
    StepIndicator.tsx            indikátor kroků
  types/receipt.ts               typy (ReceiptData, ReceiptItem, Person, ...)
  lib/utils.ts                   formátování měny, výpočet podílů
  lib/share-image.ts             kreslení obrázku vyúčtování
```

## Omezení

- Přesnost čtení závisí na kvalitě fotky (ostrost, osvětlení, zalomený papír).
- Rate limit endpointu je v paměti procesu, takže platí jen pro jeden Node proces.
- Rozpracovaný nákup se ukládá do `localStorage` prohlížeče.
- Jedna účtenka počítá s jednou měnou.
