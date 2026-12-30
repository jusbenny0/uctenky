"use client";

import { useRef, useState } from "react";
import { Settings } from "lucide-react";
import type { AnalysisResponse, ReceiptData } from "@/types/receipt";
import { cn, formatCurrency } from "@/lib/utils";
import { resizeImage } from "@/lib/image";
import { Chevron, Screen } from "./ui";

export interface KeyHandlers { onSaved?: (key: string) => void; onCancel?: () => void }

interface HomeScreenProps {
  current: ReceiptData | null;
  apiKey: string;
  serverKey: boolean | undefined;
  isBack: boolean;
  onAnalysisComplete: (data: ReceiptData, imagePreviewUrl?: string) => void;
  onRequestApiKey: (reason: string | null, handlers?: KeyHandlers) => void;
  onContinue: () => void;
  onSettings: () => void;
}

const MAX_BYTES = 8 * 1024 * 1024;
// Strop na vstupu, jen ochrana paměti před zmenšením; reálný limit po zmenšení je MAX_BYTES.
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const TOO_LARGE_MESSAGE = "Fotka je moc velká. Vyfoťte účtenku přímo tady.";
const KEY_REASON = "Na přečtení účtenky je potřeba klíč. Fotka počká.";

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

/** Rozdělená účtenka: u každého řádku je vidět, komu patří. */
function ReceiptArt() {
  const rows = [[92, 34, "K"], [72, 28, "M"], [104, 34, "P"], [60, 26, "K"]] as const;
  return (
    <svg viewBox="0 0 232 268" className="h-auto w-[min(232px,34dvh)] drop-shadow-[0_14px_28px_rgb(0_0_0/0.12)]" aria-hidden="true">
      <path d="M0 18A18 18 0 0 1 18 0h196a18 18 0 0 1 18 18v248L212.67 256L193.33 266L174.00 256L154.67 266L135.33 256L116.00 266L96.67 256L77.33 266L58.00 256L38.67 266L19.33 256L0.00 266z" className="fill-card" />
      <rect x="76" y="26" width="80" height="10" rx="5" className="fill-ink" />
      {rows.map(([name, price, who], i) => (
        <g key={i} transform={`translate(0 ${64 + i * 36})`}>
          <circle cx="32" cy="8" r="12" className={who === "K" ? "fill-blue" : "fill-fill"} />
          <text x="32" y="12.2" textAnchor="middle" fontSize="12" fontWeight="600" className={who === "K" ? "fill-white" : "fill-ink"}>{who}</text>
          <rect x="54" y="4" width={name} height="8" rx="4" className="fill-fill" />
          <rect x={210 - price} y="4" width={price} height="8" rx="4" className="fill-fill" />
        </g>
      ))}
      <rect x="22" y="208" width="188" height="1" className="fill-line" />
      <rect x="22" y="222" width="52" height="10" rx="5" className="fill-ink" />
      <rect x="152" y="222" width="58" height="10" rx="5" className="fill-ink" />
    </svg>
  );
}

export function HomeScreen({ current, apiKey, serverKey, isBack, onAnalysisComplete, onRequestApiKey, onContinue, onSettings }: HomeScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<{ preview: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasPendingFile, setHasPendingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingFileRef = useRef<File | null>(null);

  const askForKey = (file: File) => {
    pendingFileRef.current = file;
    setHasPendingFile(true);
    onRequestApiKey(KEY_REASON, {
      onSaved: (key) => { pendingFileRef.current = null; setHasPendingFile(false); processFile(file, key); },
      onCancel: () => setError("Bez klíče se účtenka nepřečte."),
    });
  };

  const processFile = async (file: File, keyOverride?: string) => {
    if (!file.type.startsWith("image/")) { setError("Tohle není obrázek. Vyberte fotku účtenky."); return; }
    if (file.size > MAX_INPUT_BYTES) { setError(TOO_LARGE_MESSAGE); return; }
    const activeKey = keyOverride ?? apiKey;
    setError(null);
    const preview = URL.createObjectURL(file);
    setLoading({ preview });

    try {
      // Když zmenšení selže (typicky HEIC), pošle se originál.
      const uploadFile = await resizeImage(file).then((r) => r.file, () => file);
      if (uploadFile.size > MAX_BYTES) throw new Error(TOO_LARGE_MESSAGE);
      const body = new FormData();
      body.append("receipt", uploadFile);
      const response = await fetch("/api/analyze-receipt", { method: "POST", headers: activeKey ? { "x-gemini-api-key": activeKey } : {}, body });
      const result: AnalysisResponse = await response.json();
      if (result.code === "missing_key") {
        URL.revokeObjectURL(preview);
        askForKey(file);
        return;
      }
      if (!response.ok || !result.success || !result.data) throw new Error(result.error || "Účtenku se nepodařilo přečíst.");
      pendingFileRef.current = null;
      setHasPendingFile(false);
      onAnalysisComplete(result.data, preview);
    } catch (err: unknown) {
      URL.revokeObjectURL(preview);
      // TypeError z fetch a SyntaxError z JSON mají anglický text, který člověku nic neřekne.
      const known = err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError);
      setError(known ? err.message : "Spojení se nepovedlo. Zkuste to znovu.");
    } finally {
      setLoading(null);
    }
  };

  const onInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) processFile(file);
    event.target.value = "";
  };

  const openPicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    if (!apiKey && serverKey === false) {
      onRequestApiKey(null, { onSaved: () => ref.current?.click() });
      return;
    }
    ref.current?.click();
  };

  if (loading) {
    return (
      <Screen title="Účtenky" heading={null}>
        <div className="flex min-h-[70dvh] flex-col items-center justify-center" aria-live="polite" aria-busy="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={loading.preview} alt="" className="max-h-[44dvh] w-auto max-w-[64vw] rounded-[14px] object-contain lg:max-w-sm" onError={(e) => { e.currentTarget.hidden = true; }} />
          <p className="mt-7 text-[22px] font-bold tracking-tight">Čtu účtenku</p>
          <span className="spinner mt-4" aria-hidden="true" />
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      title="Účtenky"
      narrow
      isBack={isBack}
      actions={<button type="button" onClick={onSettings} className="nav-btn" aria-label="Nastavení"><Settings className="h-6 w-6" strokeWidth={1.9} /></button>}
    >
      <div
        className={cn("mx-auto flex min-h-[calc(100dvh-150px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-[460px] flex-col rounded-[28px] lg:min-h-[min(620px,calc(100dvh-160px))] lg:bg-card lg:p-8", isDragging && "ring-3 ring-tint")}
        onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) processFile(f); }}
      >
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onInput} />
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onInput} />

        {current && (
          <div className="group">
            <button type="button" className="row" onClick={onContinue}>
              <span className="min-w-0 flex-1 truncate">{current.storeName || "Účtenka"}</span>
              <span className="num text-ink-2">{formatCurrency(current.total, current.currency)}</span>
              <Chevron />
            </button>
          </div>
        )}

        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          <ReceiptArt />
          {error && <p role="alert" className="mt-6 max-w-[30ch] text-red">{error}</p>}
          {error && hasPendingFile && (
            <button type="button" onClick={() => pendingFileRef.current && askForKey(pendingFileRef.current)} className="nav-btn mt-1 font-semibold">Zadat klíč</button>
          )}
        </div>

        <div className="space-y-2.5">
          <button type="button" onClick={() => openPicker(cameraInputRef)} className="btn btn-blue pointer-fine:hidden">Vyfotit účtenku</button>
          <button type="button" onClick={() => openPicker(fileInputRef)} className="btn btn-gray pointer-fine:bg-blue pointer-fine:text-white">Vybrat fotku</button>
          <button type="button" onClick={() => onAnalysisComplete(DEMO)} className="nav-btn w-full">Zkusit na ukázce</button>
        </div>
      </div>
    </Screen>
  );
}
