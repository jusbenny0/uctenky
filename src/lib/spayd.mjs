/**
 * QR Platba (SPAYD 1.0), https://qr-platba.cz/pro-vyvojare/specifikace-formatu/
 * Hodnoty se drží znaků, které se do QR vejdou úsporně (velká písmena bez diakritiky).
 */
import { isValidIban } from "./account.mjs";

export const MAX_HALIRE = 999999999; // AM má nejvýš 10 znaků: 9999999.99
const MAX_MESSAGE = 60;

/** Měna z účtenky je volný text; QR Platba je jen pro koruny. @param {string} currency */
export function isCzk(currency) {
  return /^(kč|kc|czk|,-)\.?$/i.test(currency.trim());
}

/** @param {string} text @param {number} max */
export function spaydText(text, max = MAX_MESSAGE) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^0-9A-Z $+\-./:]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, max)
    .trim();
}

/**
 * @param {{ iban: string, halire: number, currency: string, message: string }} payment
 * @returns {string | null} null, když se QR vytvořit nedá (jiná měna, nulová částka, neplatný účet)
 */
export function buildSpayd({ iban, halire, currency, message }) {
  if (!isCzk(currency) || !isValidIban(iban)) return null;
  if (!Number.isInteger(halire) || halire <= 0 || halire > MAX_HALIRE) return null;
  const amount = `${Math.floor(halire / 100)}.${String(halire % 100).padStart(2, "0")}`;
  const msg = spaydText(message);
  return `SPD*1.0*ACC:${iban}*AM:${amount}*CC:CZK${msg ? `*MSG:${msg}` : ""}`;
}
