// Cizí měna, kurz ČNB a přepočet na haléře. Lístek je vymyšlený, jen tvar odpovídá ČNB.
import test from "node:test";
import assert from "node:assert/strict";
import { createRates, parseCnb } from "../src/lib/cnb.mjs";
import { currencyCode, formatRate, isRate, parseRate, rateNote, rateUnit, toHalire, unitLabel } from "../src/lib/currency.mjs";
import { buildSpayd } from "../src/lib/spayd.mjs";

const HEAD = "05.12.2026 #235\nzemě|měna|množství|kód|kurz\n";
const LIST = `${HEAD}EMU|euro|1|EUR|24,490\nIndonesie|rupie|1000|IDR|1,250\nMaďarsko|forint|100|HUF|6,739\n`;
const plain = (s) => s.replace(/\u00a0/g, " ");

test("měna z účtenky", () => {
  const cases = { EUR: ["€", "EUR", "eur", " Euro "], USD: ["$", "USD", "US$"], PLN: ["zł", "PLN", "zl", "ZŁ"], GBP: ["£", "GBP"], HUF: ["Ft", "HUF", "Ft."], CZK: ["Kč", "CZK", "kc"], CHF: ["CHF"] };
  for (const [code, texts] of Object.entries(cases)) for (const t of texts) assert.equal(currencyCode(t), code, t);
  for (const t of ["", "?", "peníze", "E", "1€"]) assert.equal(currencyCode(t), null, t);
});

test("lístek ČNB i s množstvím", () => {
  assert.deepEqual(parseCnb(LIST), { date: "05.12.2026", rates: { EUR: 24.49, IDR: 0.00125, HUF: 0.06739 } });
  assert.ok(parseCnb(LIST.replaceAll("\n", "\r\n")));
});

test("nečekaný lístek se odmítne celý", () => {
  for (const bad of [
    "", "<html></html>", HEAD, LIST.replace("05.12.2026", "dnes"), LIST.replace("množství|kód", "kód|množství"), LIST.replace("|100|", "|0|"), LIST.replace("|100|", "|7|"),
    LIST.replace("24,490", "24.490"), LIST.replace("24,490", "-24,490"), LIST.replace("24,490", "0,000"), LIST.replace("24,490", "99999,000"), LIST.replace("HUF", "EUR"),
    LIST.replace("EMU|", ""), `${LIST}něco navíc\n`, LIST + "x".repeat(20000),
  ]) assert.equal(parseCnb(bad), null, bad.slice(0, 80));
});

test("server si kurz pamatuje a výpadek přežije", async (t) => {
  t.mock.method(console, "error", () => {});
  let time = 0, calls = 0, reply = () => new Response(LIST);
  const get = createRates({ now: () => time, fetch: async (url, init) => { calls++; assert.ok(url.startsWith("https://www.cnb.cz/") && init.signal); return reply(); } });
  const minute = 60_000, hour = 60 * minute;
  assert.equal((await Promise.all([get(), get(), get()]))[2].rates.EUR, 24.49);
  time = 2 * hour; await get();
  assert.equal(calls, 1);
  reply = () => { throw new Error("vypršel čas"); };
  time = 4 * hour;
  assert.equal((await get()).rates.EUR, 24.49);
  await get();
  assert.equal(calls, 2, "po chybě se minutu nezkouší");
  time = 25 * hour;
  assert.equal(await get(), null, "den starý kurz už ne");
  reply = () => new Response("údržba");
  time += 2 * minute;
  assert.equal(await get(), null);
  reply = () => new Response(LIST, { status: 500 });
  time += 2 * minute;
  assert.equal(await get(), null);
  reply = () => new Response(LIST);
  time += 2 * minute;
  assert.equal((await get()).rates.HUF, 0.06739);
});

test("kurz napsaný ručně", () => {
  assert.equal(parseRate("24,49", 1), 24.49);
  assert.equal(parseRate(" 25.1 ", 1), 25.1);
  assert.equal(parseRate("6,739", 100), 0.06739);
  for (const bad of ["", "0", "0,00", "-5", "abc", "24,49 Kč", "1e3", "1,2,3", "1001", "Infinity"]) assert.equal(parseRate(bad, 1), null, bad);
  for (const bad of [undefined, null, NaN, 0, -1, Infinity, "24", 1001]) assert.ok(!isRate(bad));
});

test("popis kurzu", () => {
  assert.equal(formatRate(24.49, 1), "24,49");
  assert.equal(rateNote(24.49, "€").replace(/\u00a0/g, " "), "kurz 24,49");
  assert.equal(plain(rateNote(0.06739, "Ft")), "kurz 6,739 za 100 HUF");
  assert.equal(plain(unitLabel("zł")), "1 PLN");
  assert.equal(plain(unitLabel("body")), "1 body");
  assert.equal(rateUnit("IDR"), 1000);
});

test("přepočet na haléře", () => {
  assert.equal(toHalire(1009, 24.49), 24710);
  assert.equal(toHalire(50, 24.49), 1225); // 1224,5 nahoru
  assert.equal(toHalire(150, 0.07), 11); // 10,5; v desetinných číslech 10,500000000000002
  assert.equal(toHalire(100, 1.005), 101); // 100,5; v desetinných číslech 100,49999999999999
  assert.equal(toHalire(1000000, 0.06739), 67390);
  assert.equal(toHalire(0, 24.49), 0);
  assert.equal(toHalire(-50, 24.49), -1225);
  assert.match(buildSpayd({ iban: "CZ6508000000192000145399", halire: toHalire(1009, 24.49), currency: "Kč", message: "" }), /\*AM:247\.10\*CC:CZK$/);
});
