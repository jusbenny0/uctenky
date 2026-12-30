"use client";

import { useEffect, useState } from "react";
import type { ReceiptData } from "@/types/receipt";
import { currencyCode, formatRate, isRate, parseRate, rateUnit, unitLabel } from "@/lib/currency.mjs";
import { isCzk } from "@/lib/spayd.mjs";
import { Chevron, Sheet, useSheetClose } from "./ui";

/** Kurz ČNB pro měnu účtenky: číslo, `null` když není, `undefined` dokud se zjišťuje. */
export function useCnbRate(currency: string): number | null | undefined {
  const code = isCzk(currency) ? null : currencyCode(currency);
  const [found, setFound] = useState<{ code: string; rate: number | null } | null>(null);
  useEffect(() => {
    if (!code) return;
    let active = true;
    fetch("/api/kurz", { signal: AbortSignal.timeout(8000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { const rate: unknown = data?.rates?.[code]; return isRate(rate) ? rate : null; })
      .catch(() => null)
      .then((rate) => { if (active) setFound({ code, rate }); });
    return () => { active = false; };
  }, [code]);
  if (!code) return null;
  return found?.code === code ? found.rate : undefined;
}

/** Jediný řádek o kurzu. Bez kurzu řekne, co chybí, aby QR kód nezmizel potichu. */
export function RateRow({ receipt, loading, onClick }: { receipt: ReceiptData; loading: boolean; onClick: () => void }) {
  const { currency, rate } = receipt;
  return (
    <button type="button" className="row" onClick={onClick}>
      <span className={rate || loading ? "min-w-0 flex-1 text-ink-2 tabular-nums" : "min-w-0 flex-1"}>
        {rate ? `Kurz ${formatRate(rate, rateUnit(currency))}\u00a0Kč za ${unitLabel(currency)}` : loading ? "Zjišťuji kurz" : "Zadejte kurz, ať jde vytvořit QR\u00a0kód"}
      </span>
      <Chevron />
    </button>
  );
}

function RateForm({ receipt, cnb, onSave }: { receipt: ReceiptData; cnb: number | null; onSave: (rate: number) => void }) {
  const close = useSheetClose();
  const { currency, rate } = receipt;
  const unit = rateUnit(currency);
  const [draft, setDraft] = useState(rate ? formatRate(rate, unit) : "");
  const [bad, setBad] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const value = parseRate(draft, unit); if (value === null) setBad(true); else close(() => onSave(value)); }}>
      <div className="group">
        <label className="row">
          <span className="row-label">{unitLabel(currency)}</span>
          <input data-autofocus value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }} inputMode="decimal" maxLength={14} className="input text-right tabular-nums" autoComplete="off" aria-invalid={bad} />
          <span>Kč</span>
        </label>
      </div>
      {bad && <p role="alert" className="note text-red">Zadejte kurz jako číslo.</p>}
      <button type="submit" className="btn btn-main mt-5">Uložit</button>
      {cnb && cnb !== rate && <button type="button" onClick={() => close(() => onSave(cnb))} className="btn btn-gray mt-2.5">Použít kurz ČNB {formatRate(cnb, unit)}</button>}
    </form>
  );
}

export function RateSheet({ onClose, ...form }: { receipt: ReceiptData; cnb: number | null; onSave: (rate: number) => void; onClose: () => void }) {
  return <Sheet title="Kurz" onClose={onClose}><RateForm {...form} /></Sheet>;
}
