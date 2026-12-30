import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Person, PersonSummary, ReceiptData } from "@/types/receipt";
import { splitHalireEvenly } from "@/lib/split.mjs";
import { isRounding } from "@/lib/price.mjs";
import { isRate, toHalire } from "@/lib/currency.mjs";
import { isCzk } from "@/lib/spayd.mjs";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Lidé bez jména se rozlišují písmenem: A, B, C … */
export function personLetter(index: number): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return index < letters.length ? letters[index] : String(index + 1);
}

/** „0,5 l“ a „s hranolky“ se na konci řádku nerozdělí. */
export function keepTogether(text: string): string {
  return text.replace(/(\d) (?=\p{L}{1,2}(?!\p{L}))/gu, "$1\u00a0").replace(/(?<=^| )([ksvzouai]) /giu, "$1\u00a0");
}

/** 1 položka, 2 položky, 5 položek */
export function plural(n: number, one: string, few: string, many: string): string {
  return `${n}\u00a0${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
}

/** Datum z účtenky je většinou RRRR-MM-DD; cokoli jiného se ukáže tak, jak je. */
export function formatDate(date?: string): string {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date?.trim() ?? "");
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : (date?.trim() ?? "");
}

/** Zobrazované jméno: když je prázdné, použije se štítek „Osoba A“. */
export function personLabel(name: string, index: number): string {
  return name.trim() || `Osoba ${personLetter(index)}`;
}

/** Má aspoň jedna částka haléře? Pak je ukáže celý sloupec, aby číslice seděly pod sebou. */
export function hasCents(amounts: number[]): boolean {
  return amounts.some((a) => Math.round(a * 100) % 100 !== 0);
}

/** Celé koruny bez „,00“. Haléře se nikdy nezaokrouhlují pryč; `cents` je vynutí kvůli sloupci. */
export function formatCurrency(amount: number, currency = "Kč", cents = hasCents([amount])): string {
  const digits = cents || hasCents([amount]) ? 2 : 0;
  return `${(Math.round(amount * 100) / 100).toLocaleString("cs-CZ", { minimumFractionDigits: digits, maximumFractionDigits: digits })}\u00a0${currency}`;
}

/** Částka z účtenky v haléřích k zaplacení. Bez kurzu se cizí měna přepočítat nedá a vrátí se null. */
export function payHalire(amount: number, { currency, rate }: ReceiptData): number | null {
  const cents = Math.round(amount * 100);
  if (isCzk(currency)) return cents;
  return isRate(rate) ? toHalire(cents, rate) : null;
}

/**
 * Kolik kdo platí: sdílená položka se dělí rovným dílem mezi přiřazené lidi.
 * Z3: dělení se počítá v celých haléřích metodou největšího zbytku (`splitHalireEvenly`),
 * aby součet podílů vždy seděl na haléř s cenou položky i s celkem na účtence.
 * `price` je cena za celý řádek (ne za kus), `quantity` je jen informace - viz typ `ReceiptItem`.
 */
export function summarize(receipt: ReceiptData, people: Person[]) {
  const totalsHalire = new Map<string, number>(people.map((p) => [p.id, 0]));
  const itemsByPerson = new Map<string, PersonSummary["items"]>(people.map((p) => [p.id, []]));

  for (const item of receipt.items) {
    const n = item.assignedTo.length;
    if (n === 0) continue;
    const shares = splitHalireEvenly(Math.round(item.price * 100), n);
    item.assignedTo.forEach((personId, idx) => {
      const shareHalire: number = shares[idx] ?? 0;
      const current = totalsHalire.get(personId);
      if (current === undefined) return; // osoba byla mezitím odebrána
      totalsHalire.set(personId, current + shareHalire);
      itemsByPerson.get(personId)?.push({ item, sharePrice: shareHalire / 100, splitCount: n });
    });
  }

  const summaries: PersonSummary[] = people.map((person, index) => ({
    person,
    index,
    items: itemsByPerson.get(person.id) ?? [],
    total: (totalsHalire.get(person.id) ?? 0) / 100,
  }));

  const totalHalire = Math.round(receipt.total * 100);
  const assignedHalire = receipt.items
    .filter((it) => it.assignedTo.length > 0)
    .reduce((s, it) => s + Math.round(it.price * 100), 0);
  const unassignedCount = receipt.items.filter((it) => it.assignedTo.length === 0 && Math.round(it.price * 100) !== 0).length;
  const differenceHalire = totalHalire - assignedHalire;

  return {
    summaries,
    assigned: assignedHalire / 100,
    unassignedCount,
    difference: differenceHalire / 100,
    isMatch: unassignedCount === 0 && isRounding(differenceHalire),
  };
}
