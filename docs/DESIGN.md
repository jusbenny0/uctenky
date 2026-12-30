# Účtenky: vzhled

Zdroj pravdy pro vzhled. Appka se má chovat a vypadat jako aplikace na iPhonu.
Předlohy: dělení účtu v Revolutu a Monzu, Tricount, Apple Peněženka, seskupené seznamy v Nastavení iOS.

## Logo a vlastní rys
- Značka je účtenka s utrženým spodním okrajem a znaménkem děleno. Bílý papír, černé znaménko, oranžová plocha.
- Mřížka 32 × 32: papír 20 široký, čtyři zuby, čára 12 × 3,2, tečky o poloměru 2,2. Zdroj je `src/app/icon.svg`.
- 32 a 16 px mají vlastní jednodušší kresbu srovnanou na pixely (`src/app/favicon.ico`), v 16 px jen tři zuby a hranaté tečky.
- Maskovatelná ikona (`public/icon-maskable-512.png`) má značku zmenšenou na 80 %.
- Utržený okraj je jediný ozdobný prvek a patří jen tomu, co je účtenka nebo její díl: úvod, ústřižky lidí, vyúčtování, platba, obrázek ke sdílení. Třída `.torn`.

## Zásady
- Na každé obrazovce jedna hlavní věc a jedno oranžové tlačítko.
- Žádné vysvětlující řádky pod nadpisy, poli a tlačítky. Text je jen chyba, stav nebo popisek.
- Oranžová znamená hlavní tlačítko nebo „tohle je vybrané“. Ostatní akce jsou černé (v tmavém režimu bílé). Červená znamená chybu, něco nerozděleného nebo mazání. Jiné barvy nejsou.
- Lidé se píšou jménem, bez koleček s iniciálami.
- Bez emoji, přechodů a ozdob.

## Barvy
Tokeny jsou v `src/app/globals.css`, světlý i tmavý režim podle systému.

| token | světlý | tmavý | použití |
|---|---|---|---|
| `--bg` | `#f2f2f7` | `#000000`, v listu `#1c1c1e` | pozadí |
| `--card` | `#ffffff` | `#1c1c1e`, v listu `#2c2c2e` | seznam |
| `--ink` | `#000000` | `#ffffff` | text |
| `--ink-2` | `#66666c` | `#a0a0a7` | vedlejší text |
| `--brand` | `#ff5b1f` | `#ff5b1f` | tlačítko, výběr, úvod |
| `--on-brand` | `#17140f` | `#17140f` | text na oranžové |
| `--paper` | `#ffffff` | `#ffffff` | papír v logu a na platbě |
| `--red` | `#b80d38` | `#ff7f99` | chyba, mazání; do růžova, aby se nepletla s oranžovou |

Na oranžové je vždy tmavý text (kontrast 6 : 1), nikdy bílý (3 : 1).

## Písmo a míry
- Systémové písmo zařízení (na iPhonu San Francisco). Jediný webový font je Martian Mono, a jen na obrázku ke sdílení.
- Velký nadpis 34/700, text 17, vedlejší 15, popisek 13. Pole nikdy pod 16 px, jinak Safari přiblíží stránku.
- Částky mají číslice stejné šířky a nelámou se. Celé koruny jsou bez „,00“; jakmile má ve sloupci haléře jedna částka, mají je všechny.
- Dotyková plocha aspoň 44 px, tlačítko 52 px. Zaoblení: seznam 14, tlačítko 26, list 20.

## Obrazovky
1. **Účtenky**: logo přes obrazovku, papír visí z horní hrany. Vyfotit nebo vybrat. Rozdělaná účtenka je nad tlačítky.
2. **Kdo platí?**: jména, Enter přidá dalšího.
3. **Kdo co měl?**: nahoře ústřižek pro každého se jménem a částkou, vybraný je delší a oranžový. Klepnutí na řádek mu položku dá nebo vezme. „Upravit“ přepne na úpravu položek a součtu.
4. **Vyúčtování**: celkem, lidé a částky, číslo účtu. Klepnutí na člověka otevře list s obrázkem, který odejde, a pod ním všechny jeho položky (na obrázku nejvýš 12 řádků). Rozdíl do 1 Kč je zaokrouhlení a nehlásí se.
5. **Platba** (`/platba`): pro toho, kdo platí. Částka, QR a řádky ke zkopírování.

Na telefonu se vedlejší věci otevírají v listu zespodu, který jde stáhnout prstem. Od 1024 px je vlevo panel (účtenka, lidé, částky) a vpravo obsah; listy jsou okna uprostřed.

## Obrázek ke sdílení
- Kreslí se v prohlížeči (`src/lib/share-image.ts`), šířka 1080 px, vždy světlý.
- Účtenka z tiskárny na oranžové, papír visí z horní hrany. Písmo Martian Mono, názvy vlevo, částky vpravo pod sebou.
- Nejdřív obchod a datum, pak kdo a kolik, dvojitá čára, položky, přerušovaná čára, QR a číslo účtu. Dole malá značka a adresa.
- Písmo se musí načíst před kreslením (`loadFont`), jinak by se spadlo do jiného.
- QR je černý na bílé, čtvercové body aspoň 8 px, okraj 4 body, bez loga uvnitř.

## Pohyb
Křivka `cubic-bezier(0.32, 0.72, 0, 1)`: obrazovka 0,38 s, list 0,42 s, výběr ústřižku 0,3 s, papír na úvodu vyjede za 0,7 s. Při omezeném pohybu bez animací.
