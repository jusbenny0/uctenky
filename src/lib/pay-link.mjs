/**
 * Odkaz na platební stránku. Všechno je za `#`, takže to prohlížeč nikdy neposílá na server.
 * Obsah odkazu může napsat kdokoli, proto se při čtení všechno znovu ověřuje a QR se skládá
 * až z ověřených hodnot.
 *
 * @typedef {{ iban: string, halire: number, currency: string, message: string, payee: string, store: string }} Payment
 */
import { isValidIban } from "./account.mjs";
import { MAX_HALIRE } from "./spayd.mjs";

const VERSION = "1";
const LIMITS = { currency: 8, message: 60, payee: 60, store: 80 };
const MAX_LENGTH = 2000;

/** Bez řídicích a směrových znaků, které umí text na obrazovce přeházet. @param {string} text @param {number} max */
export function clean(text, max) {
  const flat = text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim();
  return Array.from(flat).slice(0, max).join("").trim();
}

/** JSON v UTF-8 jako base64url. @param {unknown} data */
export function pack(data) {
  const binary = Array.from(new TextEncoder().encode(JSON.stringify(data)), (b) => String.fromCharCode(b)).join("");
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Opak `pack`; poškozený text vrátí null. @param {string} text @returns {unknown} */
export function unpack(text) {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

/** @param {Payment} p @returns {string} část adresy za `#` */
export function encodePayment(p) {
  return `${VERSION}.${pack([
    p.iban, p.halire, clean(p.currency, LIMITS.currency), clean(p.message, LIMITS.message), clean(p.payee, LIMITS.payee), clean(p.store, LIMITS.store),
  ])}`;
}

/** @param {string} hash s `#` i bez něj @returns {Payment | null} */
export function decodePayment(hash) {
  const text = hash.replace(/^#/, "");
  if (text.length > MAX_LENGTH || !text.startsWith(`${VERSION}.`)) return null;
  const data = unpack(text.slice(VERSION.length + 1));
  if (!Array.isArray(data) || data.length !== 6) return null;
  const [iban, halire, currency, message, payee, store] = data;
  if (!isValidIban(iban)) return null;
  if (typeof halire !== "number" || !Number.isInteger(halire) || halire <= 0 || halire > MAX_HALIRE) return null;
  if (![currency, message, payee, store].every((v) => typeof v === "string")) return null;
  return {
    iban,
    halire,
    currency: clean(currency, LIMITS.currency),
    message: clean(message, LIMITS.message),
    payee: clean(payee, LIMITS.payee),
    store: clean(store, LIMITS.store),
  };
}
