"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import type { AnalysisResponse, ReceiptData } from "@/types/receipt";
import { cn } from "@/lib/utils";
import { resizeImage } from "@/lib/image";

interface ReceiptUploaderProps {
  onAnalysisComplete: (data: ReceiptData, imagePreviewUrl?: string) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  apiKey: string;
  serverKey: boolean | undefined;
  onRequestApiKey: (reason: string | null, handlers?: { onSaved?: (key: string) => void; onCancel?: () => void }) => void;
}

const MAX_BYTES = 8 * 1024 * 1024;
// Strop na vstupu, jen ochrana paměti před zmenšením; reálný limit po zmenšení je MAX_BYTES.
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const TOO_LARGE_MESSAGE = "Fotka je moc velká. Vyfoťte účtenku tlačítkem Vyfotit.";

const DEMO: ReceiptData = {
  storeName: "Pizzerie Na Růžku",
  date: "2026-12-05",
  currency: "Kč",
  total: 1084,
  items: [
    { id: "demo-1", name: "Pizza Quattro Formaggi", price: 245, quantity: 1, assignedTo: [] },
    { id: "demo-2", name: "Pizza Prosciutto e Funghi", price: 235, quantity: 1, assignedTo: [] },
    { id: "demo-3", name: "Hovězí burger s hranolky", price: 279, quantity: 1, assignedTo: [] },
    { id: "demo-4", name: "Pilsner Urquell 0,5 l", price: 180, quantity: 3, assignedTo: [] },
    { id: "demo-5", name: "Malinová limonáda 0,5 l", price: 85, quantity: 1, assignedTo: [] },
    { id: "demo-6", name: "Espresso lungo", price: 60, quantity: 1, assignedTo: [] },
  ],
};

export function ReceiptUploader({ onAnalysisComplete, isLoading, setIsLoading, apiKey, serverKey, onRequestApiKey }: ReceiptUploaderProps) {
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingFileRef = useRef<File | null>(null);
  const [hasPendingFile, setHasPendingFile] = useState(false);

  const processFile = async (file: File, keyOverride?: string) => {
    if (!file.type.startsWith("image/")) { setError("Tohle není obrázek. Vyfoťte účtenku nebo vyberte JPEG, PNG či HEIC."); return; }
    if (file.size > MAX_INPUT_BYTES) { setError(TOO_LARGE_MESSAGE); return; }
    const activeKey = keyOverride ?? apiKey;
    setError(null);
    setIsLoading(true);
    setStatus("Zmenšuji fotku");
    const preview = URL.createObjectURL(file);

    let uploadFile: File = file;
    try {
      const resized = await resizeImage(file);
      uploadFile = resized.file;
    } catch {
      // Zmenšení selhalo (např. nepodporovaný HEIC), pošle se originál.
      uploadFile = file;
    }

    if (uploadFile.size > MAX_BYTES) {
      URL.revokeObjectURL(preview);
      setIsLoading(false);
      setStatus("");
      setError(TOO_LARGE_MESSAGE);
      return;
    }

    try {
      const body = new FormData();
      body.append("receipt", uploadFile);
      setStatus("Odesílám fotku");
      const response = await fetch("/api/analyze-receipt", { method: "POST", headers: activeKey ? { "x-gemini-api-key": activeKey } : {}, body });
      const result: AnalysisResponse = await response.json();
      if (result.code === "missing_key") {
        URL.revokeObjectURL(preview);
        pendingFileRef.current = file;
        setHasPendingFile(true);
        onRequestApiKey(
          "Na čtení účtenky je potřeba Gemini klíč. Fotka zůstává, po uložení se přečte.",
          {
            onSaved: (key) => { pendingFileRef.current = null; setHasPendingFile(false); processFile(file, key); },
            onCancel: () => { setError("Bez klíče se účtenka nepřečte."); },
          }
        );
        return;
      }
      if (!response.ok || !result.success || !result.data) throw new Error(result.error || "Účtenku se nepodařilo přečíst.");
      pendingFileRef.current = null;
      setHasPendingFile(false);
      onAnalysisComplete(result.data, preview);
    } catch (err: unknown) {
      URL.revokeObjectURL(preview);
      setError(err instanceof Error ? err.message : "Spojení se serverem selhalo.");
    } finally {
      setIsLoading(false);
      setStatus("");
    }
  };

  const onInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) processFile(file);
    event.target.value = "";
  };

  const retryWithKey = () => {
    const file = pendingFileRef.current;
    if (!file) return;
    onRequestApiKey(
      "Na čtení účtenky je potřeba Gemini klíč. Fotka zůstává, po uložení se přečte.",
      {
        onSaved: (key) => { pendingFileRef.current = null; processFile(file, key); },
        onCancel: () => { setError("Bez klíče se účtenka nepřečte."); },
      }
    );
  };

  const openPicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    if (!apiKey && serverKey === false) {
      onRequestApiKey(null, { onSaved: () => ref.current?.click() });
      return;
    }
    ref.current?.click();
  };

  if (isLoading) {
    return (
      <div aria-live="polite" aria-busy="true">
        <p className="label text-ink-soft">Tisknu</p>
        <p className="wide mt-2 text-2xl font-extrabold">{status || "Čtu účtenku"}…</p>
        <div className="mt-6 space-y-3" aria-hidden="true">
          {[72, 54, 80, 46, 64].map((w, i) => (
            <div key={i} className="leader print-line" style={{ animationDelay: `${i * 0.18}s` }}>
              <span className="h-3 bg-rule" style={{ width: `${w * 0.6}%` }} />
              <span className="fill" />
              <span className="h-3 w-16 bg-rule" />
            </div>
          ))}
        </div>
        <p className="num mt-6 text-xs text-ink-soft">Obvykle 5 až 15 sekund.</p>
      </div>
    );
  }

  return (
    <div
      onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) processFile(f); }}
      className={cn("-m-2 p-2 outline-2 outline-offset-0 outline-transparent", isDragging && "outline-dashed outline-ink")}
    >
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onInput} />
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onInput} />

      <h2 className="wide text-[1.75rem] font-extrabold leading-[1.05] sm:text-4xl">Vyfoťte účtenku.</h2>
      <p className="mt-3 max-w-[34ch] text-[0.95rem] leading-relaxed text-ink-soft">
        Položky a ceny z ní vyčte Gemini. Vy jen klepnete, kdo co měl, a pošlete partě, kolik kdo platí.
      </p>

      <div className="mt-7 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => openPicker(cameraInputRef)} className="btn-ink">
          <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Vyfotit
        </button>
        <button type="button" onClick={() => openPicker(fileInputRef)} className="btn-line">
          <ImagePlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Vybrat soubor
        </button>
      </div>
      <p className="num mt-3 hidden text-xs text-ink-soft sm:block">Nebo obrázek přetáhněte na pásku. JPEG, PNG, HEIC, větší fotky se zmenší automaticky.</p>

      {error && (
        <div role="alert" className="mt-6 border-l-[3px] border-red pl-3">
          <p className="label text-red">Nepřečteno</p>
          <p className="mt-1 text-sm">{error}</p>
          {hasPendingFile && (
            <button type="button" onClick={retryWithKey} className="btn-line mt-3">Zadat klíč</button>
          )}
        </div>
      )}

      <hr className="rule-dash my-7" />

      <div className="leader">
        <span className="text-sm">Účtenku po ruce nemáte?</span>
        <span className="fill" />
        <button type="button" onClick={() => onAnalysisComplete(DEMO)} className="link-ink shrink-0 font-semibold">
          Ukázkový nákup
        </button>
      </div>
      <div className="leader">
        <span className="text-sm">Gemini klíč</span>
        <span className="fill" />
        <button type="button" onClick={() => onRequestApiKey(null)} className="link-ink shrink-0 text-ink-soft">
          {apiKey ? "vlastní, změnit" : serverKey ? "serverový, zadat vlastní" : "chybí, zadat"}
        </button>
      </div>
    </div>
  );
}
