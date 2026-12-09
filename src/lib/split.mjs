/**
 * Čistá logika dělení peněz na haléře beze ztráty (Z3).
 * Počítá se v celých haléřích, aby desetinná čísla v JS (plovoucí čárka) nezpůsobila,
 * že součet podílů nesedí na korunu/haléř s celkovou částkou.
 *
 * Plain JS (ne .ts), aby šel soubor spustit i čistým node bez TS loaderu
 * ve scripts/test-split.mjs a zároveň se importoval z src/lib/utils.ts (allowJs).
 */

/**
 * Rozdělí celočíselnou částku v haléřích na `n` podílů metodou největšího zbytku.
 * Celočíselné dělení dá základ pro každého; haléře, co zbyly po dělení, dostane
 * postupně prvních `remainder` podílů v pořadí, v jakém byly zadané (deterministické).
 *
 * @param {number} totalHalire Celková částka v haléřích (celé číslo, může být 0).
 * @param {number} n Počet podílů (kladné celé číslo).
 * @returns {number[]} Pole o délce `n` s podíly v haléřích; jejich součet je přesně `totalHalire`.
 */
export function splitHalireEvenly(totalHalire, n) {
  if (!Number.isInteger(n) || n <= 0) return [];
  const total = Number.isFinite(totalHalire) ? Math.round(totalHalire) : 0;
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/**
 * Rozdělí částku v korunách (desetinné číslo) na `n` podílů tak, aby součet podílů
 * seděl na haléř. Částka se nejdřív zaokrouhlí na celé haléře, pak se dělí metodou
 * největšího zbytku (viz `splitHalireEvenly`).
 *
 * @param {number} amount Částka v korunách (může mít desetiny).
 * @param {number} n Počet podílů.
 * @returns {number[]} Pole o délce `n` s podíly v korunách na 2 desetinná místa;
 *   součet podílů je přesně rovný `amount` zaokrouhlené na haléře.
 */
export function splitAmountEvenly(amount, n) {
  const totalHalire = Math.round(amount * 100);
  return splitHalireEvenly(totalHalire, n).map((h) => h / 100);
}
