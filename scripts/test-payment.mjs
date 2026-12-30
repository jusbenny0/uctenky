// Účet, IBAN, QR Platba a platební odkaz. Spustit: node scripts/test-payment.mjs
// Čísla účtů jsou ukázková (registr IBAN, specifikace QR Platby) nebo smyšlená.
import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "uqr";
import jsQR from "jsqr";
import { bankName, bankWarning, formatAccount, isValidIban, parseAccount } from "../src/lib/account.mjs";
import { buildSpayd, isCzk, spaydText } from "../src/lib/spayd.mjs";
import { decodePayment, encodePayment } from "../src/lib/pay-link.mjs";
import { flipSign, isRounding, parsePrice } from "../src/lib/price.mjs";
import { renderedFor } from "../src/lib/rendered.mjs";
import { splitHalireEvenly } from "../src/lib/split.mjs";
import { decodeReceipt, encodeReceipt, isReceiptLink } from "../src/lib/receipt-link.mjs";

const IBAN = "CZ6508000000192000145399";
const iban = (input) => { const r = parseAccount(input); return r.ok ? r.iban : null; };
const error = (input) => { const r = parseAccount(input); return r.ok ? null : r.error; };
const pack = (data) => `1.${Buffer.from(typeof data === "string" ? data : JSON.stringify(data)).toString("base64url")}`;

test("české číslo na IBAN a zpět", () => {
  assert.equal(iban("19-2000145399/0800"), IBAN);
  assert.equal(iban(" 000019 – 2000145399 / 0800 "), IBAN);
  assert.equal(iban("1265098001/5500"), "CZ5855000000001265098001");
  assert.equal(formatAccount(IBAN), "19-2000145399/0800");
  assert.equal(formatAccount("CZ5855000000001265098001"), "1265098001/5500");
  assert.equal(bankName(IBAN), "Česká spořitelna");
});

test("IBAN i s mezerami a malými písmeny", () => {
  assert.equal(iban("cz65 0800 0000 1920 0014 5399"), IBAN);
  assert.equal(iban("SK31 1200 0000 1987 4263 7541"), "SK3112000000198742637541");
  assert.equal(iban("DE89 3704 0044 0532 0130 00"), "DE89370400440532013000");
  assert.equal(formatAccount("DE89370400440532013000"), "DE89 3704 0044 0532 0130 00");
});

test("každý překlep v jedné číslici se pozná", () => {
  for (const [good, skip] of [["19-2000145399/0800", "/"], ["CZ6508000000192000145399", null]]) {
    const end = skip ? good.indexOf(skip) : good.length;
    for (let i = 0; i < end; i++) {
      if (!/\d/.test(good[i])) continue;
      for (let d = 0; d < 10; d++) {
        if (String(d) === good[i]) continue;
        assert.equal(iban(good.slice(0, i) + d + good.slice(i + 1)), null, `${good} pozice ${i} -> ${d}`);
      }
    }
  }
});

test("chyby jsou srozumitelné", () => {
  assert.match(error(""), /Zadejte/);
  assert.match(error("2000145399"), /kód banky/);
  assert.match(error("2000145399/"), /kód banky/);
  assert.match(error("2000145399/080"), /4 číslice/);
  assert.match(error("2000145398/0800"), /překlep/);
  assert.match(error("0000000000/0800"), /překlep/);
  assert.match(error("12a4/0800"), /jen číslice/);
  assert.match(error("CZ650800000019200014539"), /24 znaků, tady je 23/);
  assert.match(error("CZ6608000000192000145399"), /překlep/);
});

test("IBAN s platným mod 97, ale vadným českým číslem neprojde", () => {
  const bban = "08000000192000145398";
  const check = String(98n - (BigInt(`${bban}123500`) % 97n)).padStart(2, "0");
  assert.equal(isValidIban(`CZ${check}${bban}`), false);
});

test("text QR Platby", () => {
  const base = { iban: IBAN, halire: 41000, currency: "Kč", message: "Pizzerie Na Růžku - Žofie" };
  assert.equal(buildSpayd(base), `SPD*1.0*ACC:${IBAN}*AM:410.00*CC:CZK*MSG:PIZZERIE NA RUZKU - ZOFIE`);
  assert.match(buildSpayd({ ...base, halire: 5 }), /\*AM:0\.05\*/);
  assert.match(buildSpayd({ ...base, halire: 123456 }), /\*AM:1234\.56\*/);
  assert.equal(buildSpayd({ ...base, message: "" }), `SPD*1.0*ACC:${IBAN}*AM:410.00*CC:CZK`);
  assert.equal(buildSpayd({ ...base, halire: 0 }), null);
  assert.equal(buildSpayd({ ...base, halire: 1.5 }), null);
  assert.equal(buildSpayd({ ...base, halire: 1e9 }), null);
  assert.equal(buildSpayd({ ...base, currency: "€" }), null);
  assert.equal(buildSpayd({ ...base, iban: "CZ00" }), null);
});

test("zpráva neporuší formát", () => {
  assert.equal(spaydText("a*AM:1.00*ACC:x%2A\n"), "A AM:1.00 ACC:X 2A");
  assert.ok(spaydText("Žluťoučký kůň ".repeat(20)).length <= 60);
  const nasty = buildSpayd({ iban: IBAN, halire: 100, currency: "CZK", message: "x*AM:9999.00" });
  assert.equal(nasty, `SPD*1.0*ACC:${IBAN}*AM:1.00*CC:CZK*MSG:X AM:9999.00`);
});

test("poznání korun", () => {
  for (const c of ["Kč", "kč", "CZK", "Kc", " Kč "]) assert.ok(isCzk(c), c);
  for (const c of ["EUR", "€", "$", "PLN", ""]) assert.ok(!isCzk(c), c);
});

test("QR se přečte zpět", () => {
  const text = buildSpayd({ iban: IBAN, halire: 999999999, currency: "Kč", message: "Ž".repeat(60) });
  const { data, size } = encode(text, { ecc: "M", border: 4 });
  const scale = 6;
  const side = size * scale;
  const px = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    px.set(data[Math.floor(y / scale)][Math.floor(x / scale)] ? [0, 0, 0, 255] : [255, 255, 255, 255], (y * side + x) * 4);
  }
  assert.equal(jsQR(px, side, side)?.data, text);
});

const PAYMENT = { iban: IBAN, halire: 41000, currency: "Kč", message: "Pizzerie Na Růžku - Žofie", payee: "Klára Vzorová", store: "Pizzerie Na Růžku" };

test("odkaz tam a zpět", () => {
  const hash = encodePayment(PAYMENT);
  assert.match(hash, /^1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodePayment(`#${hash}`), PAYMENT);
});

test("poškozený nebo podvržený odkaz se odmítne", () => {
  const hash = encodePayment(PAYMENT);
  const list = [IBAN, 100, "Kč", "a", "b", "c"];
  for (const bad of [
    "", "#", "2.abc", hash.slice(0, -5), "1.%%%", pack("null"), pack("{}"), pack("[]"), `1.${"A".repeat(3000)}`,
    pack(list.with(0, "CZ6608000000192000145399")), pack(list.with(0, { toString: 1 })), pack(list.with(1, -5)), pack(list.with(1, "100")),
    pack(list.with(1, 1e12)), pack(list.with(2, null)), pack([...list, "navíc"]),
  ]) assert.equal(decodePayment(bad), null, bad.slice(0, 40));
});

test("text z odkazu je jen krátký prostý text", () => {
  const p = decodePayment(pack([IBAN, 100, "Kč", "a\u202Eb\nc", "x".repeat(500), "<img src=x onerror=alert(1)>"]));
  assert.equal(p.message, "a b c");
  assert.equal(p.payee.length, 60);
  assert.equal(p.store, "<img src=x onerror=alert(1)>"); // vypisuje se jako text, ne jako HTML
});

test("neznámý kód banky upozorní, ale uložit jde", () => {
  for (const code of ["0880", "9999"]) {
    const r = parseAccount(`19-2000145399/${code}`);
    assert.ok(r.ok);
    assert.match(bankWarning(r.iban), new RegExp(`${code}.*překlep`));
  }
  assert.equal(bankWarning(IBAN), null);
  assert.equal(bankWarning("DE89370400440532013000"), null);
});

test("cena včetně slevy", () => {
  assert.equal(parsePrice("1 084,50"), 1084.5);
  for (const t of ["-50", "−50", "– 50,00"]) assert.equal(parsePrice(t, { negative: true }), -50, t);
  assert.equal(parsePrice("-50"), null);
  assert.equal(parsePrice("abc", { negative: true }), null);
  assert.equal(parsePrice("-", { negative: true }), null);
  assert.equal(flipSign("50"), "-50");
  assert.equal(flipSign("−50"), "50");
  assert.equal(splitHalireEvenly(-5000, 3).reduce((a, b) => a + b, 0), -5000);
});

test("rozdíl do koruny je zaokrouhlení", () => {
  assert.ok(isRounding(100) && isRounding(-100) && isRounding(0));
  assert.ok(!isRounding(101) && !isRounding(-101));
});

test("starý obrázek po změně zadání nejde poslat", () => {
  const before = { account: "starý" };
  const after = { account: "nový" };
  const done = { request: before, result: "obrázek" };
  assert.deepEqual(renderedFor(null, before), { image: null, failed: false });
  assert.deepEqual(renderedFor(done, before), { image: "obrázek", failed: false });
  assert.deepEqual(renderedFor(done, after), { image: null, failed: false }); // nový se ještě kreslí
  assert.deepEqual(renderedFor({ request: after, result: null }, after), { image: null, failed: true }); // nový se nepovedl
});

const RECEIPT = {
  store: "Pizzerie Na Růžku", date: "2026-12-05", currency: "Kč", totalHalire: 45050,
  items: [{ name: "Pizza Žampionová", halire: 24500, quantity: 1 }, { name: "Káva", halire: 25550, quantity: 3 }, { name: "Sleva", halire: -5000, quantity: 1 }],
};
const ROWS = [["Káva", 5500, 1]];
const packReceipt = (data) => `#u=${pack(data)}`;

test("účtenka v odkazu tam a zpět", () => {
  const hash = encodeReceipt(RECEIPT);
  assert.match(hash, /^u=1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeReceipt(`#${hash}`), RECEIPT);
  // Tvar je dohodnutý, odkaz se skládá i jinde.
  assert.deepEqual(decodeReceipt(packReceipt(["Bistro", "", "EUR", 5500, ROWS])), { store: "Bistro", date: "", currency: "EUR", totalHalire: 5500, items: [{ name: "Káva", halire: 5500, quantity: 1 }] });
  assert.ok(isReceiptLink(`#${hash}`) && isReceiptLink("#u=nesmysl"));
  assert.ok(!isReceiptLink("") && !isReceiptLink("#neco") && !isReceiptLink(`#${encodePayment(PAYMENT)}`));
});

test("poškozená, dlouhá nebo cizí účtenka se odmítne", () => {
  const hash = encodeReceipt(RECEIPT);
  const list = ["Bistro", "2026-12-05", "Kč", 5500, ROWS];
  const row = (...r) => packReceipt(list.with(4, [r]));
  for (const bad of [
    "", "#", "#u=", "#u=1.", "#u=1.%%%", hash.slice(0, -5), hash.replace("u=1.", "u=2."), `#${encodePayment(PAYMENT)}`, `#u=${encodePayment(PAYMENT)}`,
    `#u=1.${"A".repeat(8000)}`, packReceipt("null"), packReceipt("{}"), packReceipt([]), packReceipt([...list, "navíc"]),
    packReceipt(list.with(0, null)), packReceipt(list.with(1, 5)), packReceipt(list.with(2, "")), packReceipt(list.with(3, "5500")),
    packReceipt(list.with(3, 55.5)), packReceipt(list.with(3, -1)), packReceipt(list.with(3, 1e12)), packReceipt(list.with(4, [])), packReceipt(list.with(4, {})),
    packReceipt(list.with(4, Array(201).fill(["a", 1, 1]))), row("a", 1), row("a", 1, 1, 1), row(5, 1, 1), row("a", 1.5, 1), row("a", -1e12, 1),
    row("a", 1, 0), row("a", 1, -1), row("a", 1, "1"), row("a", 1, 1e9),
  ]) assert.equal(decodeReceipt(bad), null, bad.slice(0, 60));
  assert.equal(decodeReceipt(packReceipt(list.with(4, Array(200).fill(["a", 1, 1])))).items.length, 200);
});

test("texty účtenky z odkazu jsou krátký prostý text", () => {
  const r = decodeReceipt(packReceipt(["x".repeat(500), "5.\n12.", "Kč", 100, [["a\u202Eb<b>", 100, 1], [" ", 100, 1]]]));
  assert.equal(r.store.length, 80);
  assert.equal(r.date, "5. 12.");
  assert.equal(r.items[0].name, "a b<b>");
  assert.equal(r.items[1].name, "Položka");
});
