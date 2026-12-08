import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Person, PersonSummary, ReceiptData } from "@/types/receipt";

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

/** Kolik kdo platí: sdílená položka se dělí rovným dílem mezi přiřazené lidi. */
export function summarize(receipt: ReceiptData, people: Person[]) {
  const summaries: PersonSummary[] = people.map((person, index) => {
    const items = receipt.items
      .filter((item) => item.assignedTo.includes(person.id))
      .map((item) => ({ item, splitCount: item.assignedTo.length, sharePrice: item.price / item.assignedTo.length }));
    const total = Math.round(items.reduce((sum, it) => sum + it.sharePrice, 0) * 100) / 100;
    return { person, index, items, total };
  });
  const assigned = Math.round(receipt.items.filter((it) => it.assignedTo.length > 0).reduce((s, it) => s + it.price, 0) * 100) / 100;
  const unassignedCount = receipt.items.filter((it) => it.assignedTo.length === 0).length;
  const difference = Math.round((receipt.total - assigned) * 100) / 100;
  return { summaries, assigned, unassignedCount, difference, isMatch: Math.abs(difference) <= 0.05 };
}
