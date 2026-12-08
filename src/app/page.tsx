"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { KeyRound, Receipt, Sparkles, Eye, X, ShieldAlert } from "lucide-react";
import { ReceiptData, ReceiptItem, Person } from "@/types/receipt";
import { StepIndicator, Step } from "@/components/StepIndicator";
import { ReceiptUploader } from "@/components/ReceiptUploader";
import { PeopleManager } from "@/components/PeopleManager";
import { ItemAssigner } from "@/components/ItemAssigner";
import { BillOverview } from "@/components/BillOverview";
import { getPersonColor, formatCurrency } from "@/lib/utils";

const initialPeople = (): Person[] => [0, 1].map((index) => ({ id: `person-${index + 1}`, name: `Člověk ${index + 1}`, color: getPersonColor(index).bg }));

function ApiKeyDialog({ value, onClose, onSave, onRemove }: { value: string; onClose: () => void; onSave: (key: string) => void; onRemove: () => void }) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { const close = (event: KeyboardEvent) => event.key === "Escape" && onClose(); window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(23_37_34_/_0.45)] p-4" role="dialog" aria-modal="true" aria-labelledby="api-key-title">
      <div className="card w-full max-w-sm p-5 sm:p-6" onClick={(event) => event.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between gap-4"><div><div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><KeyRound className="h-5 w-5" /></div><h2 id="api-key-title" className="text-lg font-bold">Gemini API klíč</h2><p className="mt-1 text-sm text-[var(--ink-muted)]">Pro čtení účtenek potřebujeme váš klíč.</p></div><button className="touch-target rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]" onClick={onClose} aria-label="Zavřít dialog"><X className="mx-auto h-5 w-5" /></button></div>
        <label className="block text-sm font-semibold" htmlFor="gemini-api-key">API klíč</label>
        <input ref={inputRef} id="gemini-api-key" type="password" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="AIza…" autoComplete="off" className="mt-2 h-12 w-full rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base tracking-wide" />
        <p className="mt-3 flex gap-2 text-xs leading-relaxed text-[var(--warning)]"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />Klíč se uloží do localStorage tohoto prohlížeče. XSS útok by k němu mohl získat přístup.</p>
        <div className="mt-5 flex gap-2"><button type="button" onClick={onClose} className="touch-target flex-1 rounded-[var(--radius-control)] border border-[var(--line)] font-semibold hover:bg-[var(--surface-muted)]">Zrušit</button><button type="button" onClick={() => onSave(draft.trim())} disabled={!draft.trim()} className="touch-target flex-1 rounded-[var(--radius-control)] bg-[var(--accent)] font-bold text-white hover:bg-[var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-40">Uložit klíč</button></div>
        {value && <button type="button" onClick={onRemove} className="mt-4 w-full text-center text-xs font-semibold text-[var(--danger)] underline underline-offset-2">Odstranit uložený klíč</button>}
      </div>
    </div>
  );
}

export default function Home() {
  const [currentStep, setCurrentStep] = useState<Step>("upload");
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [people, setPeople] = useState<Person[]>(initialPeople);

  const saveApiKey = (key: string) => { window.localStorage.setItem("gemini_api_key", key); setApiKey(key); setShowApiKeyDialog(false); };
  const removeApiKey = () => { window.localStorage.removeItem("gemini_api_key"); setApiKey(""); setShowApiKeyDialog(false); };
  const handleAnalysisComplete = (data: ReceiptData, previewUrl?: string) => { setReceiptData(data); setImagePreviewUrl(previewUrl || null); setCurrentStep("people"); };
  const handleUpdatePeople = (updatedPeople: Person[]) => { setPeople(updatedPeople); if (receiptData) { const validIds = new Set(updatedPeople.map((p) => p.id)); setReceiptData({ ...receiptData, items: receiptData.items.map((item) => ({ ...item, assignedTo: item.assignedTo.filter((id) => validIds.has(id)) })) }); } };
  const handleUpdateItems = (updatedItems: ReceiptItem[]) => { if (receiptData) setReceiptData({ ...receiptData, items: updatedItems }); };
  const handleReset = () => { if (window.confirm("Začít nový nákup? Rozdělení bude vymazáno.")) { setReceiptData(null); setImagePreviewUrl(null); setCurrentStep("upload"); setPeople(initialPeople()); } };

  return <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-3 py-3 sm:py-6"><div className="w-full space-y-4">
    <header className="flex items-center justify-between gap-2 px-1 pt-1"><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-lg shadow-[var(--accent)]/20"><Receipt className="h-5 w-5" /></div><div><div className="flex items-center gap-2"><h1 className="text-base font-black tracking-tight">Účtenky</h1><span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-bold text-[var(--accent-strong)]"><Sparkles className="h-3 w-3" />AI</span></div><p className="text-[11px] leading-none text-[var(--ink-muted)]">Rozpočítání nákupu bez dohadů</p></div></div><div className="flex items-center gap-2">{receiptData && imagePreviewUrl && <button type="button" onClick={() => setShowImageModal(true)} className="touch-target rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] shadow-sm" aria-label="Zobrazit fotku účtenky"><Eye className="mx-auto h-4 w-4" /></button>}<button type="button" onClick={() => setShowApiKeyDialog(true)} className="touch-target rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] shadow-sm hover:text-[var(--accent)]" aria-label="Nastavit Gemini API klíč" title="Nastavit API klíč"><KeyRound className="mx-auto h-4 w-4" /></button>{receiptData && <div className="rounded-xl border border-[var(--line)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-strong)] tabular-nums">{formatCurrency(receiptData.total, receiptData.currency)}</div>}</div></header>
    <StepIndicator currentStep={currentStep} onStepClick={setCurrentStep} hasReceipt={!!receiptData} hasPeople={people.length > 0} />
    <div className="pt-1">{currentStep === "upload" && <ReceiptUploader onAnalysisComplete={handleAnalysisComplete} isLoading={isLoading} setIsLoading={setIsLoading} apiKey={apiKey} onRequestApiKey={() => setShowApiKeyDialog(true)} />}{currentStep === "people" && receiptData && <PeopleManager people={people} onUpdatePeople={handleUpdatePeople} onContinue={() => setCurrentStep("assign")} />}{currentStep === "assign" && receiptData && <ItemAssigner items={receiptData.items} people={people} currency={receiptData.currency} receiptTotal={receiptData.total} onUpdateItems={handleUpdateItems} onContinue={() => setCurrentStep("overview")} />}{currentStep === "overview" && receiptData && <BillOverview receiptData={receiptData} people={people} onBackToAssign={() => setCurrentStep("assign")} onReset={handleReset} />}</div>
  </div><footer className="py-5 text-center text-[11px] text-[var(--ink-muted)]">Účtenky · Gemini AI</footer>{showApiKeyDialog && <ApiKeyDialog value={apiKey} onClose={() => setShowApiKeyDialog(false)} onSave={saveApiKey} onRemove={removeApiKey} />}{showImageModal && imagePreviewUrl && <div role="dialog" aria-modal="true" aria-label="Náhled účtenky" className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(23_37_34_/_0.85)] p-3" onClick={() => setShowImageModal(false)}><div className="relative w-full max-w-sm rounded-3xl bg-[#172522] p-3" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between px-1 pb-2 text-white"><span className="text-xs font-bold">Vyfocená účtenka</span><button type="button" onClick={() => setShowImageModal(false)} className="touch-target rounded-xl text-white/70 hover:text-white" aria-label="Zavřít náhled"><X className="mx-auto h-5 w-5" /></button></div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imagePreviewUrl} alt="Náhled účtenky" className="mx-auto max-h-[78vh] rounded-2xl object-contain" /></div></div>}</main>;
}
