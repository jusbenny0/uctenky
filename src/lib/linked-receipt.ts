import type { ReceiptData } from "@/types/receipt";
import type { ReceiptLink } from "@/lib/receipt-link.mjs";

/** Účtenka z odkazu v podobě, se kterou pracuje aplikace. Nikomu nic nepřiřazuje. */
export function fromLink(link: ReceiptLink): ReceiptData {
  return {
    storeName: link.store || undefined,
    date: link.date || undefined,
    currency: link.currency,
    total: link.totalHalire / 100,
    items: link.items.map((it) => ({ id: `item-${crypto.randomUUID()}`, name: it.name, price: it.halire / 100, quantity: it.quantity, assignedTo: [] })),
  };
}

/** Stejná účtenka bez ohledu na to, komu už co patří. Znovu otevřený odkaz pak práci nesmaže. */
export function sameReceipt(a: ReceiptData, b: ReceiptData): boolean {
  const key = (r: ReceiptData) => JSON.stringify([r.storeName || "", r.date || "", r.currency, r.total, r.items.map((it) => [it.name, it.price, it.quantity])]);
  return key(a) === key(b);
}
