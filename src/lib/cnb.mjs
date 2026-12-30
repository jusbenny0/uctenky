/** Denní kurzy ČNB: přísné čtení a krátká paměť serveru. */
import { isRate } from "./currency.mjs";

const URL_CNB = "https://www.cnb.cz/cs/financni_trhy/devizovy_trh/kurzy_devizoveho_trhu/denni_kurz.txt";
const HEADER = "země|měna|množství|kód|kurz";
const MAX_LENGTH = 20000;
const TIMEOUT_MS = 4000;
const HOUR = 60 * 60 * 1000;
const FRESH_MS = 3 * HOUR;
const STALE_MS = 24 * HOUR;
const RETRY_MS = 60 * 1000;

/** @typedef {{ date: string, rates: Record<string, number> }} Rates */

/** Koruny za jednu jednotku měny. Jediný nečekaný řádek znamená, že se nevěří ničemu. @param {string} text @returns {Rates | null} */
export function parseCnb(text) {
  if (text.length > MAX_LENGTH) return null;
  const [first, header, ...rows] = text.trim().split(/\r?\n/);
  const date = /^(\d{2}\.\d{2}\.\d{4}) #\d{1,3}$/.exec(first ?? "")?.[1];
  if (!date || header !== HEADER || rows.length === 0) return null;
  /** @type {Record<string, number>} */
  const rates = {};
  for (const row of rows) {
    const m = /^[^|]+\|[^|]+\|(1|10|100|1000)\|([A-Z]{3})\|(\d{1,5},\d{1,3})$/.exec(row);
    if (!m || m[2] in rates) return null;
    const rate = Math.round((Number(m[3].replace(",", ".")) / Number(m[1])) * 1e9) / 1e9;
    if (!isRate(rate)) return null;
    rates[m[2]] = rate;
  }
  return { date, rates };
}

/**
 * Kurzy si pamatuje 3 hodiny. Při výpadku vrátí poslední známé, nejvýš den staré, a znovu to zkusí za minutu.
 * @param {{ fetch?: (url: string, init: RequestInit) => Promise<Response>, now?: () => number }} [deps]
 * @returns {() => Promise<Rates | null>}
 */
export function createRates({ fetch: load = (url, init) => fetch(url, init), now = Date.now } = {}) {
  /** @type {{ at: number, data: Rates } | null} */
  let saved = null;
  let retryAt = 0;
  /** @type {Promise<void> | null} */
  let running = null;

  const refresh = async () => {
    try {
      const response = await load(URL_CNB, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", redirect: "error" });
      const data = response.ok ? parseCnb(await response.text()) : null;
      if (!data) throw new Error(`Nečekaná odpověď ČNB (${response.status})`);
      saved = { at: now(), data };
    } catch (error) {
      retryAt = now() + RETRY_MS;
      console.error("Kurz ČNB se nepovedlo načíst:", error instanceof Error ? error.message : error);
    }
  };

  return async () => {
    if ((!saved || now() - saved.at > FRESH_MS) && now() >= retryAt) {
      running ??= refresh().finally(() => { running = null; });
      await running;
    }
    return saved && now() - saved.at <= STALE_MS ? saved.data : null;
  };
}
