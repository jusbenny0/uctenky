"use client";

import { useEffect, useRef, useState } from "react";
import { Settings } from "lucide-react";
import type { AnalysisResponse, ReceiptData } from "@/types/receipt";
import { cn, formatCurrency } from "@/lib/utils";
import { resizeImage } from "@/lib/image";
import { Chevron, Screen } from "./ui";

export interface KeyHandlers { onSaved?: (key: string) => void; onCancel?: () => void }

interface HomeScreenProps {
  current: ReceiptData | null;
  /** Hláška zvenku, třeba o poškozeném odkazu; vlastní chyba má přednost. */
  notice: string | null;
  apiKey: string;
  serverKey: boolean | undefined;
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

/** Značka aplikace: účtenka se znaménkem děleno. Tvar je stejný jako v `app/icon.svg`, jen visí z horní hrany. */
function Logo() {
  return (
    <svg viewBox="6 0 20 28.5" aria-hidden="true">
      <path fill="var(--paper)" d="M6-60H26V28.5L23.5 25.7L21 28.5L18.5 25.7L16 28.5L13.5 25.7L11 28.5L8.5 25.7L6 28.5Z" />
      <g fill="var(--on-brand)"><path d="M10 12.8h12v3.2H10z" /><circle cx="16" cy="8.7" r="2.2" /><circle cx="16" cy="20.1" r="2.2" /></g>
    </svg>
  );
}

export function HomeScreen({ current, notice, apiKey, serverKey, onAnalysisComplete, onRequestApiKey, onContinue, onSettings }: HomeScreenProps) {
  const [ownError, setError] = useState<string | null>(null);
  const error = ownError ?? notice;
  const [loading, setLoading] = useState<{ preview: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasPendingFile, setHasPendingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingFileRef = useRef<File | null>(null);

  // Lišta prohlížeče nad úvodem má barvu úvodu; jinde platí barvy z layoutu.
  const isHome = !loading;
  useEffect(() => {
    if (!isHome) return;
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = metas.map((m) => m.content);
    metas.forEach((m) => { m.content = "#ff5b1f"; });
    return () => metas.forEach((m, i) => { m.content = before[i]; });
  }, [isHome]);

  // Když mezitím úvod zmizí (otevřel se odkaz s účtenkou), přečtená fotka už nesmí nic přepsat.
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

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
      if (!alive.current) { URL.revokeObjectURL(preview); return; }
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
    <main
      className={cn("home", isDragging && "ring-4 ring-inset ring-on-brand")}
      onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) processFile(f); }}
    >
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onInput} />
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onInput} />
      <button type="button" onClick={onSettings} className="home-settings" aria-label="Nastavení"><Settings className="h-6 w-6" strokeWidth={2} /></button>

      <div className="home-paper"><Logo /></div>

      <div className="home-actions">
        <h1 className="mb-3 text-[44px] font-extrabold leading-none tracking-[-0.035em] lg:mb-6 lg:text-[72px]">Účtenky</h1>
        {error && (
          <div className="group text-ink">
            <p role="alert" className="row text-red">{error}</p>
            {hasPendingFile && <button type="button" onClick={() => pendingFileRef.current && askForKey(pendingFileRef.current)} className="row font-semibold">Zadat klíč</button>}
          </div>
        )}
        {current && (
          <button type="button" className="btn btn-paper !justify-between" onClick={onContinue}>
            <span className="min-w-0 truncate">{current.storeName || "Účtenka"}</span>
            <span className="num flex items-center gap-2">{formatCurrency(current.total, current.currency)}<Chevron /></span>
          </button>
        )}
        <button type="button" onClick={() => openPicker(cameraInputRef)} className="btn btn-ink pointer-fine:hidden">Vyfotit účtenku</button>
        <button type="button" onClick={() => openPicker(fileInputRef)} className="btn btn-line pointer-fine:border-transparent pointer-fine:bg-on-brand pointer-fine:text-white">Vybrat fotku</button>
        <button type="button" onClick={() => onAnalysisComplete(DEMO)} className="nav-btn w-full font-medium !text-on-brand">Zkusit na ukázce</button>
      </div>
    </main>
  );
}
