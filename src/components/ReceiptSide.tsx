import type { ReceiptData } from "@/types/receipt";
import { formatCurrency, formatDate, hasCents } from "@/lib/utils";

/** Záhlaví postranního panelu na počítači. */
export function SideHead({ receipt }: { receipt: ReceiptData }) {
  return (
    <div className="px-3 pb-5 pt-1">
      <p className="text-[22px] font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{receipt.storeName || "Účtenka"}</p>
      <p className="mt-1 text-[15px] text-ink-2 tabular-nums">{[formatDate(receipt.date), formatCurrency(receipt.total, receipt.currency)].filter(Boolean).join(" · ")}</p>
    </div>
  );
}

export function ReceiptSide({ receipt }: { receipt: ReceiptData }) {
  const cents = hasCents(receipt.items.map((it) => it.price));
  return (
    <>
      <SideHead receipt={receipt} />
      <ul className="border-t border-line pt-2 text-[15px]">
        {receipt.items.map((item) => (
          <li key={item.id} className="flex items-baseline gap-4 px-3 py-2">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name}</span>
            <span className="num text-ink-2">{formatCurrency(item.price, receipt.currency, cents)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
