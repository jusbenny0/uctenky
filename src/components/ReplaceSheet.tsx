"use client";

import type { ReceiptData } from "@/types/receipt";
import { formatCurrency } from "@/lib/utils";
import { Sheet, useSheetClose } from "./ui";

function Choice({ current, onReplace }: { current: ReceiptData; onReplace: () => void }) {
  const close = useSheetClose();
  return (
    <>
      <p className="pb-5 text-center text-ink-2 [overflow-wrap:anywhere]">Rozdělaná je {current.storeName || "Účtenka"}, {formatCurrency(current.total, current.currency)}</p>
      <button type="button" className="btn btn-main" onClick={() => close()}>Nechat moji</button>
      <button type="button" className="btn btn-red mt-2.5" onClick={() => close(onReplace)}>Nahradit novou</button>
    </>
  );
}

/** Odkaz přinesl jinou účtenku, než je rozdělaná. Zavření znamená nechat tu svoji. */
export function ReplaceSheet({ current, onReplace, onKeep }: { current: ReceiptData; onReplace: () => void; onKeep: () => void }) {
  return <Sheet title="Nahradit účtenku?" onClose={onKeep}><Choice current={current} onReplace={onReplace} /></Sheet>;
}
