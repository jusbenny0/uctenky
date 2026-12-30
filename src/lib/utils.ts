import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Person, PersonSummary, ReceiptData } from "@/types/receipt";
import { splitHalireEvenly } from "@/lib/split.mjs";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Lidé bez jména se rozlišují písmenem: A, B, C … */
export function personLetter(index: number): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return index < letters.length ? letters[index] : String(index + 1);
}

/** Zkratky do koleček: iniciály, a když by se dvě pletly, první dvě písmena jména. */
export function monograms(people: Person[]): string[] {
  const words = people.map((p) => p.name.trim().split(/\s+/).filter(Boolean));
  const short = words.map((w, i) => {
    if (w.length === 0) return personLetter(i);
    const first = Array.from(w[0])[0];
    return (w.length > 1 ? first + Array.from(w[w.length - 1])[0] : first).toLocaleUpperCase("cs-CZ");
  });
  return short.map((s, i) => {
    if (words[i].length !== 1 || short.filter((x) => x === s).length === 1) return s;
    return s + (Array.from(words[i][0])[1] ?? "").toLocaleLowerCase("cs-CZ");
  });
}

/** „0,5 l“ a „s hranolky“ se na konci řádku nerozdělí. */
export function keepTogether(text: string): string {
  return text.replace(/(\d) (?=\p{L}{1,2}(?!\p{L}))/gu, "$1\u00a0").replace(/(?<=^| )([ksvzouai]) /giu, "$1\u00a0");
}

/** 1 položka, 2 položky, 5 položek */
export function plural(n: number, one: string, few: string, many: string): string {
  return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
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

export function formatCurrency(amount: number, currency = "Kč"): string {
  const rounded = Math.round(amount * 100) / 100;
  return `${rounded.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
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
  const unassignedCount = receipt.items.filter((it) => it.assignedTo.length === 0).length;
  const differenceHalire = totalHalire - assignedHalire;

  return {
    summaries,
    assigned: assignedHalire / 100,
    unassignedCount,
    difference: differenceHalire / 100,
    isMatch: Math.abs(differenceHalire) <= 5,
  };
}
