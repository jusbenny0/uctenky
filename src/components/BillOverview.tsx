"use client";

import { useState } from "react";
import { ArrowLeft, Check, RotateCcw, Share2 } from "lucide-react";
import type { Person, ReceiptData } from "@/types/receipt";
import { cn, formatCurrency, personLabel, personLetter, summarize } from "@/lib/utils";
import { renderBillPng, stampText } from "@/lib/share-image";
import { StepFooter } from "./StepFooter";

interface BillOverviewProps {
  receiptData: ReceiptData;
  people: Person[];
  onBackToAssign: () => void;
  onReset: () => void;
}

export function BillOverview({ receiptData, people, onBackToAssign, onReset }: BillOverviewProps) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { currency, total } = receiptData;
  const { summaries, assigned, unassignedCount, difference, isMatch } = summarize(receiptData, people);
  const store = receiptData.storeName || "Účtenka";

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await renderBillPng({ receipt: receiptData, people });
      const file = new File([blob], "vyuctovani.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Vyúčtování: ${store}` });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `vyuctovani-${store.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ucet"}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setDone(true);
        setTimeout(() => setDone(false), 2500);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) console.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="tape print-in" aria-labelledby="bill-title">
        <header className="text-center">
          <p className="label text-ink-soft">Vyúčtování</p>
          <h2 id="bill-title" className="wide mt-1 text-2xl font-extrabold uppercase leading-tight sm:text-3xl">{store}</h2>
          {receiptData.date && <p className="num mt-1 text-xs text-ink-soft">{receiptData.date}</p>}
        </header>

        <hr className="rule-double" />

        <ul className="space-y-6">
          {summaries.map((s) => (
            <li key={s.person.id}>
              <div className="leader">
                <span className="flex items-center gap-2.5">
                  <span className="num grid h-7 w-7 place-items-center bg-ink text-xs font-semibold text-paper" aria-hidden="true">{personLetter(s.index)}</span>
                  <span className="text-lg font-bold">{personLabel(s.person.name, s.index)}</span>
                </span>
                <span className="fill" />
                <span className="num text-lg font-semibold">{formatCurrency(s.total, currency)}</span>
              </div>
              {s.items.length === 0 ? (
                <p className="num mt-1 pl-[2.375rem] text-xs text-ink-soft">nic nepřiřazeno</p>
              ) : (
                <ul className="num mt-1.5 space-y-0.5 pl-[2.375rem] text-xs text-ink-soft">
                  {s.items.map(({ item, sharePrice, splitCount }) => (
                    <li key={item.id} className="leader">
                      <span className="min-w-0 truncate">{item.name}</span>
                      {splitCount > 1 && <span className="shrink-0">1/{splitCount}</span>}
                      <span className="fill" />
                      <span className="shrink-0">{formatCurrency(sharePrice, currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>

        <hr className="rule-dash mt-6" />

        <dl className="num space-y-1 text-sm">
          <div className="leader"><dt>Rozděleno</dt><span className="fill" /><dd>{formatCurrency(assigned, currency)}</dd></div>
          <div className="leader font-semibold"><dt>Na účtence</dt><span className="fill" /><dd>{formatCurrency(total, currency)}</dd></div>
          {!isMatch && (
            <div className="leader text-red"><dt>{difference > 0 ? "Chybí rozdělit" : "Rozděleno navíc"}</dt><span className="fill" /><dd>{formatCurrency(Math.abs(difference), currency)}</dd></div>
          )}
        </dl>

        <div className="mt-6 flex justify-center">
          <p
            role="status"
            className={cn("stamp-in label inline-block -rotate-[4deg] border-[2.5px] px-4 py-2 text-base font-semibold", isMatch ? "border-ink text-ink" : "border-red text-red")}
          >
            {stampText({ isMatch, unassignedCount, difference }, currency)}
          </p>
        </div>
      </section>

      <StepFooter>
        <button type="button" onClick={onBackToAssign} className="btn-line on-pult px-3.5" aria-label="Zpět k položkám"><ArrowLeft className="h-4 w-4" strokeWidth={2} /></button>
        <button type="button" onClick={share} disabled={busy} className="btn-paper flex-1">
          {busy ? "Připravuji…" : done ? <><Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Staženo</> : <><Share2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Sdílet obrázek</>}
        </button>
        {confirmReset ? (
          <button type="button" onClick={onReset} onBlur={() => setConfirmReset(false)} className="btn-line on-pult !border-red !text-red" autoFocus>Opravdu smazat?</button>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="btn-line on-pult px-3.5" aria-label="Nový nákup"><RotateCcw className="h-4 w-4" strokeWidth={2} /></button>
        )}
      </StepFooter>
    </>
  );
}
