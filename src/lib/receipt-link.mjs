/**
 * Účtenka v odkazu: `/#u=1.<base64url>`. Všechno je za `#`, takže to prohlížeč neposílá na server.
 * Obsah odkazu může napsat kdokoli, proto se při čtení celý ověřuje.
 *
 * Tvar: [obchod, datum, měna, celkem v haléřích, [[název, cena řádku v haléřích, množství], ...]]
 *
 * @typedef {{ name: string, halire: number, quantity: number }} LinkItem
 * @typedef {{ store: string, date: string, currency: string, totalHalire: number, items: LinkItem[] }} ReceiptLink
 */
import { clean, pack, unpack } from "./pay-link.mjs";
import { MAX_HALIRE } from "./spayd.mjs";

const PREFIX = "u=";
const VERSION = "1";
const LIMITS = { store: 80, date: 20, currency: 8, name: 120 };
const MAX_LENGTH = 8000;
const MAX_ITEMS = 200;
const MAX_QUANTITY = 9999;

/** Je v adrese účtenka? Cizí kotvy se ignorují. @param {string} hash */
export function isReceiptLink(hash) {
  return hash.replace(/^#/, "").startsWith(PREFIX);
}

/** @param {ReceiptLink} r @returns {string} část adresy za `#` */
export function encodeReceipt(r) {
  return `${PREFIX}${VERSION}.${pack([
    clean(r.store, LIMITS.store), clean(r.date, LIMITS.date), clean(r.currency, LIMITS.currency), r.totalHalire,
    r.items.map((it) => [clean(it.name, LIMITS.name), it.halire, it.quantity]),
  ])}`;
}

/** @param {unknown} value @param {number} min @returns {value is number} */
const isAmount = (value, min) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= MAX_HALIRE;

/** @param {string} hash s `#` i bez něj @returns {ReceiptLink | null} */
export function decodeReceipt(hash) {
  const text = hash.replace(/^#/, "");
  if (text.length > MAX_LENGTH || !text.startsWith(`${PREFIX}${VERSION}.`)) return null;
  const data = unpack(text.slice(PREFIX.length + VERSION.length + 1));
  if (!Array.isArray(data) || data.length !== 5) return null;
  const [store, date, currency, totalHalire, rows] = data;
  if (typeof store !== "string" || typeof date !== "string" || typeof currency !== "string") return null;
  if (!clean(currency, LIMITS.currency) || !isAmount(totalHalire, 0)) return null;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ITEMS) return null;

  /** @type {LinkItem[]} */
  const items = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 3) return null;
    const [name, halire, quantity] = row;
    if (typeof name !== "string" || !isAmount(halire, -MAX_HALIRE)) return null;
    if (typeof quantity !== "number" || !(quantity > 0 && quantity <= MAX_QUANTITY)) return null;
    items.push({ name: clean(name, LIMITS.name) || "Položka", halire, quantity });
  }
  return { store: clean(store, LIMITS.store), date: clean(date, LIMITS.date), currency: clean(currency, LIMITS.currency), totalHalire, items };
}
