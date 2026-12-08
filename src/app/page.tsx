"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Person, ReceiptData, ReceiptItem } from "@/types/receipt";
import { STEPS, StepIndicator, type Step } from "@/components/StepIndicator";
import { ReceiptUploader } from "@/components/ReceiptUploader";
import { PeopleManager } from "@/components/PeopleManager";
import { ItemAssigner } from "@/components/ItemAssigner";
import { BillOverview } from "@/components/BillOverview";
import { formatCurrency, personLabel, personLetter, summarize } from "@/lib/utils";

const KEY_STORAGE = "gemini_api_key";
const initialPeople = (): Person[] => [0, 1].map(() => ({ id: `person-${crypto.randomUUID()}`, name: "" }));

function Sheet({ title, onClose, children, labelledBy }: { title: string; onClose: () => void; children: React.ReactNode; labelledBy: string }) {
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-pult/85 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby={labelledBy} onClick={onClose}>
      <div className="tape print-in w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <h2 id={labelledBy} className="wide text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-3 -mt-2" aria-label="Zavřít"><X className="h-5 w-5" strokeWidth={2} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ApiKeyDialog({ value, onClose, onSave, onRemove }: { value: string; onClose: () => void; onSave: (key: string) => void; onRemove: () => void }) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  return (
    <Sheet title="Gemini API klíč" onClose={onClose} labelledBy="key-title">
      <p className="mt-2 text-sm text-ink-soft">
        Když server nemá vlastní klíč, použije se váš. Zdarma ho vydá{" "}
        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="underline underline-offset-2">Google AI Studio</a>.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) onSave(draft.trim()); }} className="mt-5">
        <label htmlFor="gemini-key" className="label text-ink-soft">Klíč</label>
        <input ref={inputRef} id="gemini-key" type="password" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" spellCheck={false} className="field num" />
        <p className="num mt-3 text-xs leading-relaxed text-ink-soft">Uloží se jen v tomto prohlížeči (localStorage) a posílá se jen na náš server, který s ním zavolá Gemini.</p>
        <div className="mt-6 flex gap-2">
          {value && <button type="button" onClick={onRemove} className="btn-line !border-red !text-red">Smazat</button>}
          <button type="submit" disabled={!draft.trim()} className="btn-ink flex-1">Uložit klíč</button>
        </div>
      </form>
    </Sheet>
  );
}

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [people, setPeople] = useState<Person[]>(initialPeople);

  // Klíč žije jen v localStorage, načte se až v prohlížeči.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setApiKey(window.localStorage.getItem(KEY_STORAGE) || ""); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  const saveKey = (key: string) => { window.localStorage.setItem(KEY_STORAGE, key); setApiKey(key); setShowKey(false); };
  const removeKey = () => { window.localStorage.removeItem(KEY_STORAGE); setApiKey(""); setShowKey(false); };
  const onAnalysis = (data: ReceiptData, url?: string) => { setReceipt(data); setPreview(url || null); setStep("people"); };
  const onPeople = (next: Person[]) => {
    setPeople(next);
    if (receipt) {
      const ids = new Set(next.map((p) => p.id));
      setReceipt({ ...receipt, items: receipt.items.map((it) => ({ ...it, assignedTo: it.assignedTo.filter((id) => ids.has(id)) })) });
    }
  };
  const onItems = (items: ReceiptItem[]) => receipt && setReceipt({ ...receipt, items });
  const reset = () => { if (preview) URL.revokeObjectURL(preview); setReceipt(null); setPreview(null); setPeople(initialPeople()); setStep("upload"); };

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const live = receipt ? summarize(receipt, people) : null;

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-6xl grid-cols-1 content-start gap-x-16 px-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_34rem] lg:content-stretch lg:px-10">
      {/* Pult: značka, postup a průběžný stav */}
      <aside className="pt-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:py-12">
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="wide text-xl font-extrabold tracking-tight lg:text-6xl lg:leading-[0.95]">Účtenky</h1>
          <p className="num text-xs text-pult-muted lg:hidden">{stepIndex + 1}/{STEPS.length}</p>
        </div>
        <p className="mt-3 hidden max-w-[30ch] text-pult-muted lg:block">Vyfoťte účtenku, klepněte, kdo co měl, a pošlete partě, kolik kdo platí.</p>

        <div className="mt-3 lg:mt-12">
          <StepIndicator currentStep={step} onStepClick={setStep} hasReceipt={!!receipt} />
        </div>

        {receipt && live && (
          <div className="mt-12 hidden lg:block">
            <div className="flex items-baseline justify-between">
              <p className="label text-pult-muted">{receipt.storeName || "Účtenka"}</p>
              {preview && <button type="button" onClick={() => setShowPhoto(true)} className="label text-pult-muted underline underline-offset-4 hover:text-pult-ink">fotka</button>}
            </div>
            <ul className="num mt-3 space-y-1.5 text-sm">
              {live.summaries.map((s) => (
                <li key={s.person.id} className="flex items-baseline gap-3">
                  <span className="text-pult-muted">{personLetter(s.index)}</span>
                  <span className="min-w-0 flex-1 truncate font-sans">{personLabel(s.person.name, s.index)}</span>
                  <span>{formatCurrency(s.total, receipt.currency)}</span>
                </li>
              ))}
              <li className="flex items-baseline gap-3 border-t border-pult-line pt-2 text-pult-muted">
                <span className="flex-1">Na účtence</span>
                <span>{formatCurrency(receipt.total, receipt.currency)}</span>
              </li>
            </ul>
          </div>
        )}

        <p className="num mt-auto hidden pt-12 text-xs text-pult-muted lg:block">
          Čtení účtenek: Google Gemini.{" "}
          <button type="button" onClick={() => setShowKey(true)} className="underline underline-offset-4 hover:text-pult-ink">{apiKey ? "Vlastní klíč" : "Zadat vlastní klíč"}</button>
        </p>
      </aside>

      {/* Páska */}
      <main className="pb-6 pt-5 lg:pt-12">
        {receipt && preview && (
          <button type="button" onClick={() => setShowPhoto(true)} className="num mb-3 min-h-11 text-xs text-pult-muted underline underline-offset-4 lg:hidden">Zobrazit fotku účtenky</button>
        )}
        {step === "upload" && (
          <section className="tape print-in">
            <ReceiptUploader onAnalysisComplete={onAnalysis} isLoading={isLoading} setIsLoading={setIsLoading} apiKey={apiKey} onRequestApiKey={() => setShowKey(true)} />
          </section>
        )}
        {step === "people" && receipt && <PeopleManager people={people} onUpdatePeople={onPeople} onContinue={() => setStep("assign")} />}
        {step === "assign" && receipt && (
          <ItemAssigner items={receipt.items} people={people} currency={receipt.currency} receiptTotal={receipt.total} onUpdateItems={onItems} onContinue={() => setStep("overview")} />
        )}
        {step === "overview" && receipt && <BillOverview receiptData={receipt} people={people} onBackToAssign={() => setStep("assign")} onReset={reset} />}
      </main>

      {showKey && <ApiKeyDialog value={apiKey} onClose={() => setShowKey(false)} onSave={saveKey} onRemove={removeKey} />}
      {showPhoto && preview && (
        <Sheet title="Fotka účtenky" onClose={() => setShowPhoto(false)} labelledBy="photo-title">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Vyfocená účtenka" className="mt-4 max-h-[70dvh] w-full object-contain" />
        </Sheet>
      )}
    </div>
  );
}
