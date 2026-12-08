# Účtenky: designový směr

Stav k 8. 12. 2026, větev `redesign-2026-12`. Tenhle soubor je zdroj pravdy pro vzhled. Co tu není, se nevymýšlí.

## 1. Audit toku před redesignem

Prošlo se celé: nahrání, rozpoznání, lidé, přiřazení, přehled. Snímky `pred-*` v podkladech.

Nahrání
- Bez vlastního API klíče nejde nic: tlačítko fotky otevře dialog klíče, i když server klíč v env má. První dojem je formulář, ne účtenka.
- Ukázkový nákup (jediná cesta bez klíče) je až čtvrtý prvek pod dvěma tlačítky a odkazem.
- Odznak „AI“ s jiskrami, ikona v zaobleném čtverci, tip v tyrkysové kartě: tři generické vzory na jedné obrazovce.
- Načítání je spinner a nekonečný proužek, neříká, co se děje.

Obecně a desktop
- Na 1440 px je appka 420 px sloupec uprostřed prázdné plochy. Spodní lišta s tlačítkem se roztáhne přes celou šířku a odtrhne se od obsahu.
- Krokovník jsou čtyři dlaždice s ikonami a čárou za nimi (čára je spočítaná napevno a nesedí). Duplikuje nadpis kroku.
- Každý blok je karta se stínem a radiusem 22 px na krémovém pozadí. Přesně to, co Adam u Doto odmítl.
- Refresh stránky smaže všechno (stav jen v paměti).

Lidé
- Výchozí jména „Člověk 1, Člověk 2“. Volba počtu (pilulky 2 až 6), seznam i „Přidat dalšího“ dělají totéž třikrát.
- Mikrotitulky verzálkami („SEZNAM LIDÍ (2)“, „KLEPNĚTE PRO ÚPRAVU JMÉNA“) bez funkce.

Položky
- Filtry na mobilu přetékají (třetí je useknutý „R…“), tlačítko Přidat se s nimi pere o místo.
- Tužka a koš mají 16 px, tap target hluboko pod 44 px. „Všichni“ a „Zrušit“ jsou 11px text.
- Lidé jsou rozlišení pastelovou duhou (tyrkys, fialová, okr, růžová, modrá). Fialová je zakázaná a duha nic neříká.
- Emoji 💡 v nápovědě. Tlačítka lidí nemají `aria-pressed`.

Přehled
- Nadpis s 🎉, sdílený text plný emoji. Pruhy s podkladovou stopou u každého člověka nic neměří (podíl z celku je vidět z čísla).
- Nový nákup přes `window.confirm`.
- Částky jsou v proporcionálním písmu, sloupce čísel neladí.

Endpoint a klíč: viz `docs/SECURITY.md`.

## 2. Teze

Appka rozpočítává papírovou účtenku, tak vypadá jako účtenka. Celé rozhraní je **pokladní páska** položená na tmavém pultu: úzký pruh termopapíru s vytrženými okraji, tištěný jednou barvou inkoustu, čísla v neproporcionálním písmu srovnaná do sloupce, oddělovače z pomlček. Výsledek na konci je nová účtenka: kdo kolik platí.

Design read: nástroj (Operate) pro lidi u stolu po nákupu nebo v restauraci, jednou rukou na telefonu; zároveň ukázka do portfolia, takže desktop nesmí být zvětšený mobil.
Dials: VARIANCE 5, MOTION 3, DENSITY 6.

## 3. Systém

Barvy (jediný motiv, žádný dark mode: papír je fyzický objekt, pult je jeho okolí)
| token | hodnota | použití |
|---|---|---|
| `--pult` | `#151617` | pozadí stránky |
| `--pult-ink` | `#e6e7e3` | text na pultu |
| `--pult-muted` | `#8d908c` | vedlejší text na pultu (5,9:1) |
| `--paper` | `#eef0ec` | páska, chladný termopapír, ne krém |
| `--ink` | `#1b1c1e` | tisk |
| `--ink-soft` | `#5b5e62` | vedlejší tisk (5,6:1 na papíře) |
| `--rule` | `#b4b7b3` | tečkované a čárkované linky |
| `--red` | `#c4301c` | druhá barva termotisku: jen chyba, rozdíl, nerozdělené |

Jediný akcent je červená a znamená vždy „něco nesedí“. Výběr a primární akce jsou **inverzní tisk** (černý blok, papírový text), jak to umí termotiskárna. Lidé se nerozlišují barvou, ale písmenem: A, B, C… (štítek vedle jména i v přiřazení).

Písmo
- Archivo (variabilní, osa šířky). Nadpisy: Archivo 125 % šířky, 800, verzálky jen u hlavičky účtenky.
- IBM Plex Mono na všechna čísla, ceny, štítky lidí, oddělovače, hlavičku účtenky. `tabular-nums`.
- Žádné Geist, Inter, serif.

Tvar
- Radius 0 všude. Žádné stíny, žádný blur, žádné gradienty (kromě masky vytrženého okraje).
- Páska: max 34rem, horní a dolní okraj zubatý (CSS maska), mezi bloky čárkovaná linka z pomlček.
- Řádek položky: název, tečkovaná výplň, cena vpravo. Pod ním štítky lidí.
- Tlačítka: primární = inverzní blok s verzálkami Plex Mono, sekundární = rámeček 1,5 px inkoustu. Min. výška 48 px, štítky lidí 44 px.

Rozvržení
- Mobil (pod 1024 px): pult nahoře s názvem a krokem, páska přes celou šířku s 12px okrajem, akční lišta dole na pultu.
- Desktop: dva sloupce. Vlevo na pultu velký název, krokovník svisle (text, ne dlaždice) a průběžné součty po lidech; vpravo páska. Akční tlačítko je na konci pásky, ne přes celou obrazovku.

Pohyb (střídmě, jen kde nese obsah)
- Přechod kroku: páska „vyjede z tiskárny“, `clip-path` shora dolů, 420 ms, ease-out.
- Načítání účtenky: řádky se tisknou jeden po druhém (placeholder řádky z teček), text říká, co se děje.
- Přehled: razítko „SOUHLASÍ“ / „NESEDÍ“ dopadne jednou (scale 1,15 → 1).
- `prefers-reduced-motion`: vše bez animace, finální stavy.

Copy
- Česky, věcně, bez emoji a bez dlouhých pomlček. Jména lidí jsou nepovinná: prázdné pole ukazuje „Osoba A“ a štítek s písmenem funguje i bez jména.
- Sdílený text je čistý text bez emoji, sloupce zarovnané mezerami.

## 4. Co se vědomě nedělá
- Žádný hero, landing ani marketingový text: appka začíná rovnou účtenkou.
- Žádná ilustrace ani fotka účtenky navíc. Jediný obraz je vyfocená účtenka uživatele (náhled).
