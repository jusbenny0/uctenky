"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { formatCurrency, formatDate, monograms, personLabel, plural, summarize } from "@/lib/utils";
import { AccountRow, Avatar, Chevron, Screen, Sheet, useIsDesktop, useSheetClose } from "./ui";
import { SideHead } from "./ReceiptSide";
import { ShareView } from "./ShareView";

interface BillScreenProps {
  receipt: ReceiptData;
  people: Person[];
  account: Account | null;
  photo: React.ReactNode;
  onAccount: () => void;
  onBack: () => void;
  onFixOpen: () => void;
  onReset: () => void;
}

const PARTY = "party";

function ConfirmReset({ onReset }: { onReset: () => void }) {
  const close = useSheetClose();
  return (
    <>
      <p className="pb-5 text-center text-ink-2">Rozdělená účtenka se smaže.</p>
      <button type="button" className="btn btn-red" onClick={() => close(onReset)}>Smazat a začít znovu</button>
      <button type="button" className="btn btn-gray mt-2.5" onClick={() => close()}>Zrušit</button>
    </>
  );
}

export function BillScreen({ receipt, people, account, photo, onAccount, onBack, onFixOpen, onReset }: BillScreenProps) {
  const desktop = useIsDesktop();
  const [target, setTarget] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const sum = summarize(receipt, people);
  const short = monograms(people);
  const { currency } = receipt;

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
  const accountRow = <AccountRow account={account} onClick={onAccount} />;
  const share = chosen && (
    <ShareView key={chosen} receipt={receipt} people={people} index={chosenIndex} account={account} issue={issue ? `${issue}, ${formatCurrency(Math.abs(sum.difference), currency)}` : null} onAccount={onAccount} />
  );

  return (
    <Screen
      title={desktop ? (chosenIndex >= 0 ? personLabel(people[chosenIndex].name, chosenIndex) : "Celá parta") : receipt.storeName || "Účtenka"}
      narrow
      heading={desktop ? <h1 className="sr-only">Vyúčtování</h1> : (
        <>
          <h1 className="title" style={(receipt.storeName?.length ?? 0) > 24 ? { fontSize: 26 } : undefined}>{receipt.storeName || "Účtenka"}</h1>
          <p className="mt-1.5 text-ink-2 tabular-nums">{[formatDate(receipt.date), formatCurrency(receipt.total, currency)].filter(Boolean).join(" · ")}</p>
        </>
      )}
      back={{ label: "Položky", onClick: onBack }}
      actions={<>{photo}<button type="button" className="nav-btn" onClick={() => setConfirm(true)}>Nová účtenka</button></>}
      side={
        <>
          <SideHead receipt={receipt} />
          <div className="border-t border-line pt-2" role="group" aria-label="Komu poslat">
            <button type="button" className="row" aria-pressed={chosen === PARTY} onClick={() => setTarget(PARTY)}><Avatar text={<Users className="h-[18px] w-[18px]" strokeWidth={2} />} on={chosen === PARTY} /><span className="flex-1">Celá parta</span></button>
            {sum.summaries.map((s, i) => (
              <button key={s.person.id} type="button" className="row" aria-pressed={chosen === s.person.id} onClick={() => setTarget(s.person.id)}>
                <Avatar text={short[i]} on={chosen === s.person.id} />
                <span className="min-w-0 flex-1 truncate">{personLabel(s.person.name, i)}</span>
                <span className="num">{formatCurrency(s.total, currency)}</span>
              </button>
            ))}
          </div>
          <div className="mt-auto border-t border-line pt-2">{issueRow}{accountRow}</div>
        </>
      }
      footer={!desktop && <button type="button" className="btn btn-blue" onClick={() => setTarget(PARTY)}>Poslat celé partě</button>}
    >
      {desktop ? share : (
        <>
          {issueRow && <div className="group mb-5">{issueRow}</div>}
          <ul className="group" style={{ "--inset": "72px" } as React.CSSProperties}>
            {sum.summaries.map((s, i) => (
              <li key={s.person.id}>
                <button type="button" className="row min-h-[68px]" onClick={() => setTarget(s.person.id)}>
                  <Avatar text={short[i]} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block [overflow-wrap:anywhere]">{personLabel(s.person.name, i)}</span>
                    <span className="block whitespace-nowrap text-[15px] text-ink-2">{plural(s.items.length, "položka", "položky", "položek")}</span>
                  </span>
                  <span className="num font-semibold">{formatCurrency(s.total, currency)}</span>
                  <Chevron />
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
      {confirm && <Sheet title="Nová účtenka" onClose={() => setConfirm(false)}><ConfirmReset onReset={onReset} /></Sheet>}
    </Screen>
  );
}
