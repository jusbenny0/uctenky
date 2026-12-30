/** Čistá pravidla pro částky z účtenky, aby šla testovat přímo v node. */

/**
 * Cena, jak ji člověk napíše: „1 084,50“, sleva i „-50“ nebo „−50“.
 * @param {string} text @param {{ negative?: boolean }} [options] @returns {number | null}
 */
export function parsePrice(text, { negative = false } = {}) {
  const value = parseFloat(text.replace(/\s/g, "").replace(/^[‐-―−]/, "-").replace(",", "."));
  if (!Number.isFinite(value) || (value < 0 && !negative)) return null;
  return Math.sign(value) * Math.round(Math.abs(value) * 100) / 100 || 0;
}

/** Obrátí znaménko rozepsané ceny; číselná klávesnice iPhonu mínus nemá. @param {string} text */
export function flipSign(text) {
  const t = text.trim();
  return /^[-‐-―−]/.test(t) ? t.slice(1).trim() : `-${t}`;
}

const ROUNDING_HALIRE = 100;

/** Rozdíl do koruny je zaokrouhlení účtenky, ne chyba. Platí stejně u položek i ve vyúčtování. @param {number} halire */
export function isRounding(halire) {
  return Math.abs(halire) <= ROUNDING_HALIRE;
}
