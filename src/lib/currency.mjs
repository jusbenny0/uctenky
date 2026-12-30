/** Cizí měna a kurz ke koruně. Kurz se drží jako počet korun za jednu jednotku měny. */
import { isCzk } from "./spayd.mjs";

const SYMBOLS = new Map([["€", "EUR"], ["EURO", "EUR"], ["$", "USD"], ["US$", "USD"], ["ZŁ", "PLN"], ["ZL", "PLN"], ["£", "GBP"], ["FT", "HUF"]]);
/** Měny, u kterých se kurz uvádí za víc jednotek, stejně jako v kurzovním lístku ČNB. */
const UNITS = new Map([["HUF", 100], ["INR", 100], ["ISK", 100], ["JPY", 100], ["KRW", 100], ["PHP", 100], ["THB", 100], ["TRY", 100], ["IDR", 1000]]);
const SCALE = 1e9;
const MAX_RATE = 1000;

/** Kód měny z volného textu na účtence, jinak null. @param {string} currency @returns {string | null} */
export function currencyCode(currency) {
  if (isCzk(currency)) return "CZK";
  const text = currency.trim().replace(/\.$/, "").toUpperCase();
  return SYMBOLS.get(text) ?? (/^[A-Z]{3}$/.test(text) ? text : null);
}

/** @param {string} currency */
export function rateUnit(currency) {
  return UNITS.get(currencyCode(currency) ?? "") ?? 1;
}

/** @param {unknown} rate @returns {rate is number} */
export function isRate(rate) {
  return typeof rate === "number" && rate >= 1 / SCALE && rate <= MAX_RATE;
}

/** Kurz tak, jak ho člověk napíše, za `unit` jednotek. @param {string} text @param {number} unit @returns {number | null} */
export function parseRate(text, unit) {
  const plain = text.replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,6})?$/.test(plain)) return null;
  const rate = Math.round((Number(plain) / unit) * SCALE) / SCALE;
  return isRate(rate) ? rate : null;
}

/** „24,49“; u forintu za 100 jednotek. @param {number} rate @param {number} unit */
export function formatRate(rate, unit) {
  return (Math.round(rate * unit * 1e6) / 1e6).toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

/** „1 EUR“, „100 HUF“ @param {string} currency */
export function unitLabel(currency) {
  return `${rateUnit(currency)}\u00a0${currencyCode(currency) ?? (currency.trim() || "jednotku")}`;
}

/** Krátce na obrázek: „kurz 24,49“, „kurz 6,739 za 100 HUF“. @param {number} rate @param {string} currency */
export function rateNote(rate, currency) {
  const unit = rateUnit(currency);
  return `kurz\u00a0${formatRate(rate, unit)}${unit > 1 ? ` za ${unitLabel(currency)}` : ""}`;
}

/** Setiny cizí měny na haléře. Celými čísly, aby půlhaléř nezmizel v desetinné chybě. @param {number} cents @param {number} rate */
export function toHalire(cents, rate) {
  const scale = BigInt(SCALE);
  const two = BigInt(2);
  const value = BigInt(Math.abs(cents)) * BigInt(Math.round(rate * SCALE));
  return Math.sign(cents) * Number((value * two + scale) / (scale * two)) || 0;
}
