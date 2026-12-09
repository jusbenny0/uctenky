// Test dělení na haléře (Z3). Spustit: node scripts/test-split.mjs
// Testuje skutečnou funkci v src/lib/split.mjs (žádná kopie vzorce).
import { splitAmountEvenly, splitHalireEvenly } from "../src/lib/split.mjs";

let failed = 0;

function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed++;
    console.error(`FAIL ${label}: ocekavano ${JSON.stringify(expected)}, dostal ${JSON.stringify(actual)}`);
  } else {
    console.log(`OK   ${label}: ${JSON.stringify(actual)}`);
  }
}

function assertSumMatches(amount, shares, label) {
  const sum = Math.round(shares.reduce((s, v) => s + v, 0) * 100) / 100;
  const target = Math.round(amount * 100) / 100;
  if (sum !== target) {
    failed++;
    console.error(`FAIL ${label}: soucet podilu ${sum} != castka ${target}`);
  } else {
    console.log(`OK   ${label}: soucet podilu ${sum} == castka ${target}`);
  }
}

// 1. 100 Kc na 3 lidi: 33,34 + 33,33 + 33,33, soucet presne 100.
{
  const shares = splitAmountEvenly(100, 3);
  assertEqual(shares, [33.34, 33.33, 33.33], "100 / 3");
  assertSumMatches(100, shares, "100 / 3 soucet");
}

// 2. 0,05 Kc na 2 lidi.
{
  const shares = splitAmountEvenly(0.05, 2);
  assertEqual(shares, [0.03, 0.02], "0,05 / 2");
  assertSumMatches(0.05, shares, "0,05 / 2 soucet");
}

// 3. Ukazkovy nakup 1084 Kc (ReceiptUploader.tsx DEMO), vsechny polozky rozdelene
// mezi 4 lidi rovnym dilem - soucet podilu kazdeho cloveka musi sedet na haler
// se zaklady a celek musi sedet s celkovou castkou na uctence.
{
  const demoItems = [
    { name: "Pizza Quattro Formaggi", price: 245 },
    { name: "Pizza Prosciutto e Funghi", price: 235 },
    { name: "Hovezi burger s hranolky", price: 279 },
    { name: "Pilsner Urquell 0,5 l", price: 180 },
    { name: "Malinova limonada 0,5 l", price: 85 },
    { name: "Espresso lungo", price: 60 },
  ];
  const receiptTotal = 1084;
  const peopleCount = 4;
  const personTotalsHalire = new Array(peopleCount).fill(0);

  for (const item of demoItems) {
    const shares = splitHalireEvenly(Math.round(item.price * 100), peopleCount);
    shares.forEach((h, i) => { personTotalsHalire[i] += h; });
  }

  const sumItemsHalire = demoItems.reduce((s, it) => s + Math.round(it.price * 100), 0);
  assertEqual(sumItemsHalire, Math.round(receiptTotal * 100), "demo nakup: soucet polozek == celkova castka");

  const sumPeopleHalire = personTotalsHalire.reduce((s, v) => s + v, 0);
  assertEqual(sumPeopleHalire, sumItemsHalire, "demo nakup: soucet podilu lidi == soucet polozek");
  assertEqual(sumPeopleHalire, Math.round(receiptTotal * 100), "demo nakup: soucet podilu lidi == uctenka (1084)");
  console.log(`OK   demo nakup podily po lidech (Kc): ${personTotalsHalire.map((h) => (h / 100).toFixed(2)).join(", ")}`);
}

if (failed > 0) {
  console.error(`\n${failed} test(u) selhalo.`);
  process.exit(1);
} else {
  console.log("\nVsechny testy prosly.");
}
