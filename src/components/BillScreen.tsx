"use client";

import { useEffect, useState } from "react";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { formatCurrency, formatDate, hasCents, personLabel, plural, summarize } from "@/lib/utils";
import { AccountRow, Chevron, Screen, Sheet, useIsDesktop, useSheetClose } from "./ui";
import { SideHead } from "./ReceiptSide";
import { ShareView } from "./ShareView";
import { RateRow, RateSheet, useCnbRate } from "./Rate";
import { isCzk } from "@/lib/spayd.mjs";

interface BillScreenProps {
  receipt: ReceiptData;
  people: Person[];
  account: Account | null;
  photo: React.ReactNode;
  onAccount: () => void;
  onRate: (rate: number) => void;
  onBack: () => void;
  onFixOpen: () => void;
  onReset: () => void;
}

const PARTY = "party";

function ConfirmReset({ onReset }: { onReset: () => void }) {
  const close = useSheetClose();
  return (
    <>
      <button type="button" className="btn btn-red" onClick={() => close(onReset)}>Smazat a začít znovu</button>
      <button type="button" className="btn btn-gray mt-2.5" onClick={() => close()}>Zrušit</button>
    </>
  );
}

export function BillScreen({ receipt, people, account, photo, onAccount, onRate, onBack, onFixOpen, onReset }: BillScreenProps) {
  const desktop = useIsDesktop();
  const [target, setTarget] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const sum = summarize(receipt, people);
  const cents = hasCents(sum.summaries.map((s) => s.total));
  const { currency } = receipt;

  // První zjištěný kurz se s účtenkou uloží, aby všichni dostali částku podle stejného.
  const cnb = useCnbRate(currency);
  const [editRate, setEditRate] = useState(false);
  const foreign = !isCzk(currency);
  const rateLoading = foreign && !receipt.rate && cnb !== null;
  useEffect(() => { if (cnb && !receipt.rate) onRate(cnb); }, [cnb, receipt.rate, onRate]);

  const chosen = target ?? (desktop ? PARTY : null);
  const chosenIndex = people.findIndex((p) => p.id === chosen);
  const issue = sum.isMatch ? null : sum.unassignedCount > 0
    ? `Zbývá rozdělit ${plural(sum.unassignedCount, "položku", "položky", "položek")}`
    : sum.difference > 0 ? "Chybí rozdělit" : "Rozděleno navíc";
  const issueRow = issue && (
    <button type="button" className="row text-red" onClick={onFixOpen}>
      <span className="min-w-0 flex-1">{issue}</span>
      <span className="num">{formatCurrency(Math.abs(sum.difference), currency)}</span>
      <Chevron />
    </button>
  );
  const accountRow = (
    <>
      <AccountRow account={account} onClick={onAccount} />
      {foreign && <RateRow receipt={receipt} loading={rateLoading} onClick={() => setEditRate(true)} />}
    </>
  );
  const share = chosen && (
    <ShareView key={chosen} receipt={receipt} people={people} index={chosenIndex} account={account} issue={issue ? `${issue}, ${formatCurrency(Math.abs(sum.difference), currency)}` : null} onAccount={onAccount} rateLoading={rateLoading} onRate={() => setEditRate(true)} />
  );

  return (
    <Screen
      title={desktop ? (chosenIndex >= 0 ? personLabel(people[chosenIndex].name, chosenIndex) : "Celá parta") : receipt.storeName || "Účtenka"}
      narrow
      heading={desktop ? <h1 className="sr-only">Vyúčtování</h1> : (
        <>
          <h1 className="font-medium text-ink-2 [overflow-wrap:anywhere]">{[receipt.storeName || "Účtenka", formatDate(receipt.date)].filter(Boolean).join(" · ")}</h1>
          <p className="num mt-1 text-[clamp(38px,13vw,52px)] font-bold leading-none tracking-[-0.035em]">{formatCurrency(receipt.total, currency)}</p>
        </>
      )}
      back={{ label: "Položky", onClick: onBack }}
      actions={<>{photo}<button type="button" className="nav-btn" onClick={() => setConfirm(true)}>Nová účtenka</button></>}
      side={
        <>
          <SideHead receipt={receipt} />
          <div className="border-t border-line pt-2" role="group" aria-label="Komu poslat">
            <button type="button" className="row" aria-pressed={chosen === PARTY} onClick={() => setTarget(PARTY)}><span className="flex-1">Celá parta</span></button>
            {sum.summaries.map((s, i) => (
              <button key={s.person.id} type="button" className="row" aria-pressed={chosen === s.person.id} onClick={() => setTarget(s.person.id)}>
                <span className="min-w-0 flex-1 truncate">{personLabel(s.person.name, i)}</span>
                <span className="num">{formatCurrency(s.total, currency, cents)}</span>
              </button>
            ))}
          </div>
          <div className="mt-auto border-t border-line pt-2">{issueRow}{accountRow}</div>
        </>
      }
      footer={!desktop && <button type="button" className="btn btn-main" onClick={() => setTarget(PARTY)}>Poslat celé partě</button>}
    >
      {desktop ? share : (
        <>
          {issueRow && <div className="group mb-5">{issueRow}</div>}
          <ul className="bill torn">
            {sum.summaries.map((s, i) => (
              <li key={s.person.id}>
                <button type="button" className="row min-h-[68px] flex-wrap !gap-y-0" onClick={() => setTarget(s.person.id)}>
                  <span className="min-w-0 shrink grow basis-[min-content] text-[20px] leading-tight [overflow-wrap:break-word]">{personLabel(s.person.name, i)}</span>
                  <span className="ml-auto flex items-center gap-3"><span className="num text-[20px] font-semibold">{formatCurrency(s.total, currency, cents)}</span><Chevron /></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="group mt-5">{accountRow}</div>
          {share && (
            <Sheet title={chosenIndex >= 0 ? personLabel(people[chosenIndex].name, chosenIndex) : "Celá parta"} onClose={() => setTarget(null)}>{share}</Sheet>
          )}
        </>
      )}
      {editRate && <RateSheet receipt={receipt} cnb={cnb ?? null} onSave={onRate} onClose={() => setEditRate(false)} />}
      {confirm && <Sheet title="Nová účtenka" onClose={() => setConfirm(false)}><ConfirmReset onReset={onReset} /></Sheet>}
    </Screen>
  );
}
