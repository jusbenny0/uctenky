"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Account } from "@/types/receipt";
import { bankName, bankWarning, formatAccount, parseAccount } from "@/lib/account.mjs";
import { AccountRow, Chevron, Sheet, useSheetClose } from "./ui";

function AccountForm({ account, onSave }: { account: Account | null; onSave: (account: Account | null) => void }) {
  const close = useSheetClose();
  const [number, setNumber] = useState(account ? formatAccount(account.iban) : "");
  const [name, setName] = useState(account?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const parsed = parseAccount(number);
  const bank = parsed.ok ? bankName(parsed.iban) : null;
  const problem = error ?? (parsed.ok ? bankWarning(parsed.iban) : null);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed.ok) close(() => onSave({ iban: parsed.iban, name: name.trim() }));
        else setError(parsed.error);
      }}
    >
      <div className="group">
        <label className="row">
          <span className="row-label w-14">Účet</span>
          <input
            data-autofocus
            value={number}
            onChange={(e) => { setNumber(e.target.value); setError(null); }}
            onBlur={() => { if (number.trim() && !parsed.ok) setError(parsed.error); }}
            placeholder="123456789/0800"
            maxLength={50}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby="account-note"
            className="input tabular-nums"
          />
        </label>
        <label className="row">
          <span className="row-label w-14">Jméno</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nepovinné" maxLength={35} autoComplete="off" autoCapitalize="words" className="input" />
        </label>
      </div>
      <p id="account-note" role="status" className={problem ? "note text-red" : "note text-ink-2"}>{problem ?? bank ?? "\u00a0"}</p>
      <button type="submit" className="btn btn-main mt-4">Uložit</button>
      {account && <button type="button" onClick={() => close(() => onSave(null))} className="btn btn-red mt-2.5">Smazat číslo</button>}
    </form>
  );
}

export function AccountSheet({ account, onSave, onClose }: { account: Account | null; onSave: (account: Account | null) => void; onClose: () => void }) {
  return <Sheet title="Číslo účtu" onClose={onClose}><AccountForm account={account} onSave={onSave} /></Sheet>;
}

function KeyForm({ value, reason, onSave, onRemove }: { value: string; reason: string | null; onSave: (key: string) => void; onRemove: () => void }) {
  const close = useSheetClose();
  const [draft, setDraft] = useState(value);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) close(() => onSave(draft.trim())); }}>
      {reason && <p className="pb-4 text-center text-ink-2">{reason}</p>}
      <div className="group">
        <label className="row"><span className="row-label w-14">Klíč</span><input data-autofocus type="password" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="AIza…" autoComplete="off" spellCheck={false} className="input" /></label>
        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="row font-medium"><span className="flex-1">Získat klíč u Googlu</span><ExternalLink className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></a>
      </div>
      <p className="note text-ink-2">Uloží se jen tady, s fotkou jde přes náš server do Googlu.</p>
      <button type="submit" disabled={!draft.trim()} className="btn btn-main mt-5">Uložit</button>
      {value && <button type="button" onClick={() => close(onRemove)} className="btn btn-red mt-2.5">Smazat klíč</button>}
    </form>
  );
}

export function KeySheet({ onClose, ...form }: { value: string; reason: string | null; onSave: (key: string) => void; onRemove: () => void; onClose: () => void }) {
  return <Sheet title="Klíč Gemini" onClose={onClose}><KeyForm {...form} /></Sheet>;
}

export function SettingsSheet({ account, keyState, onAccount, onKey, onClose }: { account: Account | null; keyState: string; onAccount: () => void; onKey: () => void; onClose: () => void }) {
  return (
    <Sheet title="Nastavení" onClose={onClose}>
      <div className="group">
        <AccountRow account={account} onClick={onAccount} />
        <button type="button" className="row" onClick={onKey}><span className="row-label">Klíč Gemini</span><span className="row-value">{keyState}</span><Chevron /></button>
      </div>
    </Sheet>
  );
}
