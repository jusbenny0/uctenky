import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Person, PersonSummary, ReceiptData } from "@/types/receipt";
import { splitHalireEvenly } from "@/lib/split.mjs";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Lidé se na pásce nerozlišují barvou, ale písmenem: A, B, C … */
export function personLetter(index: number): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return index < letters.length ? letters[index] : String(index + 1);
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
