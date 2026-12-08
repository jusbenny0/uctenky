"use client";

import React, { useRef, useState } from "react";
import { Camera, Image as ImageIcon, AlertCircle, Sparkles, Zap, UploadCloud, Loader2, KeyRound } from "lucide-react";
import { ReceiptData } from "@/types/receipt";

interface ReceiptUploaderProps { onAnalysisComplete: (data: ReceiptData, imagePreviewUrl?: string) => void; isLoading: boolean; setIsLoading: (loading: boolean) => void; apiKey: string; onRequestApiKey: () => void; }

export const ReceiptUploader: React.FC<ReceiptUploaderProps> = ({ onAnalysisComplete, isLoading, setIsLoading, apiKey, onRequestApiKey }) => {
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    if (!apiKey) { onRequestApiKey(); return; }
    if (!file.type.startsWith("image/")) { setError("Vyberte prosím platný obrázek účtenky (JPEG, PNG, HEIC)."); return; }
    setError(null); setIsLoading(true); setStatusMessage("Připravuji fotku účtenky...");
    const localPreview = URL.createObjectURL(file);
    try {
      setStatusMessage("Gemini čte položky a ceny...");
      const formData = new FormData(); formData.append("receipt", file);
      const response = await fetch("/api/analyze-receipt", { method: "POST", headers: { "x-gemini-api-key": apiKey }, body: formData });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Nepodařilo se zanalyzovat účtenku.");
      setStatusMessage("Položky úspěšně načteny!"); onAnalysisComplete(result.data, localPreview);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : "Došlo k chybě při komunikaci s Gemini AI."); URL.revokeObjectURL(localPreview); }
    finally { setIsLoading(false); setStatusMessage(""); }
  };
  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => { if (event.target.files?.[0]) processFile(event.target.files[0]); event.target.value = ""; };
  const loadDemoReceipt = () => { setError(null); setIsLoading(true); setStatusMessage("Načítám vzorový nákup..."); setTimeout(() => { onAnalysisComplete({ storeName: "Restaurace & Pizzerie Na Růžku", date: new Date().toISOString().split("T")[0], currency: "Kč", total: 1084, items: [{ id: "demo-1", name: "Pizza Quattro Formaggi", price: 245, quantity: 1, assignedTo: [] }, { id: "demo-2", name: "Pizza Prosciutto e Funghi", price: 235, quantity: 1, assignedTo: [] }, { id: "demo-3", name: "Domácí hovězí burger s hranolky", price: 279, quantity: 1, assignedTo: [] }, { id: "demo-4", name: "Pilsner Urquell 0.5l (3x)", price: 180, quantity: 3, assignedTo: [] }, { id: "demo-5", name: "Domácí limonáda malinová 0.5l", price: 85, quantity: 1, assignedTo: [] }, { id: "demo-6", name: "Espresso Lungo", price: 60, quantity: 1, assignedTo: [] }] }); setIsLoading(false); setStatusMessage(""); }, 450); };
  const pickFile = () => { if (!apiKey) onRequestApiKey(); else fileInputRef.current?.click(); };

  return <div className="w-full space-y-4"><input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleInputChange} disabled={isLoading} /><input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleInputChange} disabled={isLoading} />
    <div className="card p-5 text-center sm:p-7" onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={() => setIsDragging(false)} onDrop={(event) => { event.preventDefault(); setIsDragging(false); if (event.dataTransfer.files[0]) processFile(event.dataTransfer.files[0]); }}>
      {isLoading ? <div className="py-8"><div className="mx-auto mb-5 h-2 max-w-xs overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full w-2/3 animate-[progress_1.2s_ease-in-out_infinite] rounded-full bg-[var(--accent)]" /></div><Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--accent)]" /><p className="mt-4 text-lg font-bold">Analyzuji účtenku</p><p className="mt-1 text-sm text-[var(--ink-muted)]">{statusMessage || "Gemini čte účtenku..."}</p></div> : <div className="space-y-6"><div><div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-[var(--radius-card)] border text-[var(--accent)] transition-colors ${isDragging ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)] bg-[var(--surface-muted)]"}`}><UploadCloud className="h-8 w-8" /></div><h2 className="mt-4 text-xl font-bold">Přidat účtenku</h2><p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[var(--ink-muted)]">Vyfoťte ji mobilem nebo přetáhněte obrázek sem. Položky a ceny načteme za vás.</p></div><div className="space-y-3"><button type="button" onClick={() => { if (!apiKey) onRequestApiKey(); else cameraInputRef.current?.click(); }} className="touch-target flex w-full items-center justify-center gap-3 rounded-[var(--radius-control)] bg-[var(--accent)] px-6 py-4 text-base font-bold text-white shadow-lg shadow-[var(--accent)]/20 hover:bg-[var(--accent-strong)]"><Camera className="h-5 w-5" />Vyfotit účtenku</button><button type="button" onClick={pickFile} className="touch-target flex w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)]"><ImageIcon className="h-4 w-4 text-[var(--ink-muted)]" />Vybrat obrázek</button></div><p className="text-xs text-[var(--ink-muted)]">{apiKey ? "Klíč je nastavený v tomto prohlížeči." : <button type="button" onClick={onRequestApiKey} className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] underline underline-offset-2"><KeyRound className="h-3 w-3" />Nejdřív nastavit API klíč</button>}</p><button type="button" onClick={loadDemoReceipt} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"><Zap className="h-3.5 w-3.5" />Zkusit ukázkový nákup</button></div>}
    </div>
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] p-4 text-left text-xs text-[var(--accent-strong)]"><Sparkles className="mt-0.5 h-4 w-4 shrink-0" /><div><p className="font-semibold">Tip pro nejlepší výsledek</p><p className="mt-0.5 opacity-80">Účtenku položte na rovný povrch s dobrým osvětlením.</p></div></div>
    {error && <div className="flex items-start gap-3 rounded-2xl border border-[#e8baba] bg-[#fff0f0] p-4 text-left text-[var(--danger)]"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><div className="flex-1 text-xs"><p className="font-bold">Nepodařilo se přečíst účtenku</p><p className="mt-1">{error}</p><button type="button" onClick={() => setError(null)} className="mt-2 min-h-11 font-bold underline">Zkusit znovu</button></div></div>}
  </div>;
};
