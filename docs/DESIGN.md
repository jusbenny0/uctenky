# Účtenky: vzhled

Zdroj pravdy pro vzhled. Appka se má chovat a vypadat jako aplikace na iPhonu.
Předlohy: dělení účtu v Revolutu, lístek v Apple Wallet, seskupené seznamy v Nastavení iOS.

## Zásady
- Na každé obrazovce jedna hlavní věc a jedno modré tlačítko.
- Žádné vysvětlující řádky pod nadpisy, poli a tlačítky. Text je jen chyba, stav nebo popisek.
- Modrá znamená „tohle jde zmáčknout“ nebo „tohle je vybrané“. Červená znamená chybu, něco nerozděleného nebo mazání. Jiné barvy nejsou.
- Lidé se nerozlišují barvou, ale zkratkou jména v kolečku.
- Bez emoji, přechodů a ozdob.

## Barvy
Tokeny jsou v `src/app/globals.css`, světlý i tmavý režim podle systému.

| token | světlý | tmavý | použití |
|---|---|---|---|
| `--bg` | `#f2f2f7` | `#000000`, v listu `#1c1c1e` | pozadí |
| `--card` | `#ffffff` | `#1c1c1e`, v listu `#2c2c2e` | seznam |
| `--ink` | `#000000` | `#ffffff` | text |
| `--ink-2` | `#66666c` | `#a0a0a7` | vedlejší text |
| `--blue` | `#1467eb` | `#1f6ff0` | tlačítko, výběr |
| `--tint` | `#0b5fe0` | `#5aa2ff` | modrý text |
| `--red` | `#cf1322` | `#ff6b61` | chyba, mazání |

## Písmo a míry
- Systémové písmo zařízení (na iPhonu San Francisco). Žádné webové fonty.
- Velký nadpis 34/700, text 17, vedlejší 15, popisek 13. Pole nikdy pod 16 px, jinak Safari přiblíží stránku.
- Částky mají číslice stejné šířky a nelámou se.
- Dotyková plocha aspoň 44 px, tlačítko 52 px. Zaoblení: seznam a tlačítko 14, list 20.

## Obrazovky
1. **Účtenky**: vyfotit nebo vybrat. Rozdělaná účtenka je nahoře jako řádek.
2. **Kdo platí?**: jména, Enter přidá dalšího.
3. **Kdo co měl?**: nahoře vybraný člověk, klepnutí na řádek mu položku dá nebo vezme. „Upravit“ přepne na úpravu položek a součtu.
4. **Vyúčtování**: lidé a částky, číslo účtu. Klepnutí na člověka otevře list s obrázkem, který odejde.
5. **Platba** (`/platba`): pro toho, kdo platí. Částka, QR a řádky ke zkopírování.

Na telefonu se vedlejší věci otevírají v listu zespodu, který jde stáhnout prstem. Od 1024 px je vlevo panel (účtenka, lidé, částky) a vpravo obsah; listy jsou okna uprostřed.

## Obrázek ke sdílení
- Kreslí se v prohlížeči (`src/lib/share-image.ts`), šířka 1080 px, vždy světlý.
- Bílý lístek: nahoře kdo, kolik a za co, pod perforací kam zaplatit.
- QR je černý na bílé, čtvercové body aspoň 8 px, okraj 4 body, bez loga uvnitř.

## Pohyb
Křivka `cubic-bezier(0.32, 0.72, 0, 1)`: obrazovka 0,38 s, list 0,42 s. Při omezeném pohybu bez animací.
