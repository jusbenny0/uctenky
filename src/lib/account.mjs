/**
 * Číslo účtu: kontrola a převod na IBAN. Čistý JS, aby šel testovat přímo v node.
 * Nic se odsud neposílá ani neloguje.
 */

const WEIGHTS_NUMBER = [6, 3, 7, 9, 10, 5, 8, 4, 2, 1];
const WEIGHTS_PREFIX = [10, 5, 8, 4, 2, 1];

/** Délky IBAN podle země (registr SWIFT). Jiné země projdou obecnou kontrolou délky. */
const IBAN_LENGTH = {
  AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HR: 21,
  HU: 28, IE: 22, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24,
};

/** Kódy podle číselníku ČNB z prosince 2026. Seznam se mění, proto neznámý kód jen upozorní a uložit jde. */
const BANKS = {
  "0100": "Komerční banka",
  "0300": "ČSOB",
  "0600": "MONETA",
  "0710": "ČNB",
  "0800": "Česká spořitelna",
  "2010": "Fio banka",
  "2060": "Citfin",
  "2070": "TRINITY BANK",
  "2100": "ČSOB Hypoteční banka",
  "2200": "Peněžní dům",
  "2220": "Artesa",
  "2250": "Banka CREDITAS",
  "2600": "Citibank Europe",
  "2700": "UniCredit Bank",
  "3030": "Air Bank",
  "3060": "PKO BP",
  "3500": "ING Bank",
  "4300": "Národní rozvojová banka",
  "5500": "Raiffeisenbank",
  "5800": "J&T Banka",
  "6000": "PPF banka",
  "6200": "COMMERZBANK",
  "6210": "mBank",
  "6300": "BNP Paribas",
  "6363": "Partners Banka",
  "6600": "Banking Circle",
  "6700": "Všeobecná úverová banka",
  "6800": "Sberbank CZ",
  "7101": "Penta Bank",
  "7910": "Deutsche Bank",
  "7950": "Raiffeisen stavební spořitelna",
  "7960": "ČSOB Stavební spořitelna",
  "7970": "MONETA Stavební Spořitelna",
  "7990": "Modrá pyramida stavební spořitelna",
  "8030": "Volksbank Raiffeisenbank Nordoberpfalz",
  "8040": "Oberbank",
  "8060": "Stavební spořitelna České spořitelny",
  "8090": "Česká exportní banka",
  "8150": "HSBC Continental Europe",
  "8198": "FAS finance company",
  "8220": "Payment execution",
  "8250": "Bank of China (CEE)",
  "8255": "Bank of Communications Co.",
  "8265": "Industrial and Commercial Bank of China Limited",
  "8500": "Multitude Bank",
  "8610": "Devizová burza",
  "8620": "Comgate",
  "8660": "PAYMONT",
};

/** @param {string} digits @param {number[]} weights */
function mod11(digits, weights) {
  const padded = digits.padStart(weights.length, "0");
  return weights.reduce((sum, w, i) => sum + w * Number(padded[i]), 0) % 11 === 0;
}

/** Zbytek po dělení 97 po číslicích, bez ztráty přesnosti. @param {string} iban */
function mod97(iban) {
  let rest = 0;
  for (const ch of iban.slice(4) + iban.slice(0, 4)) {
    const value = ch >= "A" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of value) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest;
}

/** @param {string} prefix @param {string} number @param {string} bank */
function czechToIban(prefix, number, bank) {
  const bban = bank + prefix.padStart(6, "0") + number.padStart(10, "0");
  const check = String(98 - mod97(`CZ00${bban}`)).padStart(2, "0");
  return `CZ${check}${bban}`;
}

/** @param {string} prefix @param {string} number */
function czechNumberOk(prefix, number) {
  return Number(number) > 0 && mod11(number, WEIGHTS_NUMBER) && mod11(prefix, WEIGHTS_PREFIX);
}

/** Platný IBAN bez mezer, velkými písmeny. @param {unknown} iban @returns {iban is string} */
export function isValidIban(iban) {
  if (typeof iban !== "string" || !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const expected = /** @type {Record<string, number>} */ (IBAN_LENGTH)[iban.slice(0, 2)];
  if (expected && iban.length !== expected) return false;
  if (mod97(iban) !== 1) return false;
  if (iban.startsWith("CZ")) return /^\d+$/.test(iban.slice(4)) && czechNumberOk(iban.slice(8, 14), iban.slice(14));
  return true;
}

/**
 * Přečte české číslo účtu nebo IBAN.
 * @param {string} input
 * @returns {{ ok: true, iban: string } | { ok: false, error: string }}
 */
export function parseAccount(input) {
  const typo = { ok: /** @type {const} */ (false), error: "Číslo účtu nesedí, nejspíš je v něm překlep." };
  const text = input.replace(/\s+/g, "").replace(/[‐-―−]/g, "-").toUpperCase();
  if (!text) return { ok: false, error: "Zadejte číslo účtu." };

  if (/^[A-Z]/.test(text)) {
    const iban = text.replace(/-/g, "");
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]*$/.test(iban)) return { ok: false, error: "IBAN začíná kódem země a dvěma číslicemi, třeba CZ65." };
    const expected = /** @type {Record<string, number>} */ (IBAN_LENGTH)[iban.slice(0, 2)];
    if (expected && iban.length !== expected) return { ok: false, error: `IBAN má mít ${expected} znaků, tady je ${iban.length}.` };
    return isValidIban(iban) ? { ok: true, iban } : { ok: false, error: "IBAN nesedí, nejspíš je v něm překlep." };
  }

  if (/[^\d/-]/.test(text)) return { ok: false, error: "Číslo účtu má jen číslice, pomlčku a lomítko." };
  const [account, bank, ...more] = text.split("/");
  if (bank === undefined || bank === "") return { ok: false, error: "Chybí kód banky za lomítkem." };
  if (more.length > 0) return typo;
  if (!/^\d{4}$/.test(bank)) return { ok: false, error: "Kód banky má 4 číslice." };
  const match = /^(?:(\d{1,6})-)?(\d{2,10})$/.exec(account);
  if (!match) return typo;
  const [, prefix = "", number] = match;
  if (!czechNumberOk(prefix, number)) return typo;
  return { ok: true, iban: czechToIban(prefix, number, bank) };
}

/** Jak účet ukázat člověku: český tvar u CZ, jinak IBAN po čtveřicích. @param {string} iban */
export function formatAccount(iban) {
  if (!/^CZ\d{22}$/.test(iban)) return iban.replace(/(.{4})(?=.)/g, "$1 ");
  const prefix = iban.slice(8, 14).replace(/^0+/, "");
  const number = iban.slice(14).replace(/^0+/, "");
  return `${prefix ? `${prefix}-` : ""}${number}/${iban.slice(4, 8)}`;
}

/** Název banky, když ho známe. @param {string} iban @returns {string | null} */
export function bankName(iban) {
  if (!iban.startsWith("CZ")) return null;
  return /** @type {Record<string, string>} */ (BANKS)[iban.slice(4, 8)] ?? null;
}

/** Upozornění na neznámý kód české banky, jinak null. @param {string} iban @returns {string | null} */
export function bankWarning(iban) {
  return iban.startsWith("CZ") && !bankName(iban) ? `Kód banky ${iban.slice(4, 8)} neznáme, možná je v něm překlep.` : null;
}
