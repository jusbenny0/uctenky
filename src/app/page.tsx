"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import type { Account, Person, ReceiptData, Step } from "@/types/receipt";
import { HomeScreen, type KeyHandlers } from "@/components/HomeScreen";
import { PeopleScreen } from "@/components/PeopleScreen";
import { ItemsScreen } from "@/components/ItemsScreen";
import { BillScreen } from "@/components/BillScreen";
import { AccountSheet, KeySheet, SettingsSheet } from "@/components/SettingsSheets";
import { Sheet } from "@/components/ui";
import { ReplaceSheet } from "@/components/ReplaceSheet";
import { decodeReceipt, isReceiptLink } from "@/lib/receipt-link.mjs";
import { fromLink, sameReceipt } from "@/lib/linked-receipt";
import { clearState, loadAccount, loadState, saveAccount, saveState } from "@/lib/storage";

const KEY_STORAGE = "gemini_api_key";
const SAVE_DEBOUNCE_MS = 400;
const STEPS: Step[] = ["upload", "people", "assign", "overview"];
const BAD_LINK = "Odkaz není celý, nechte si ho poslat znovu.";
const clearHash = () => window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
const initialPeople = (): Person[] => [0, 1].map(() => ({ id: `person-${crypto.randomUUID()}`, name: "" }));

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [keyReason, setKeyReason] = useState<string | null>(null);
  const [serverKey, setServerKey] = useState<boolean | undefined>(undefined);
  const [people, setPeople] = useState<Person[]>(initialPeople);
  const [account, setAccount] = useState<Account | null>(null);
  const [showAccount, setShowAccount] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [incoming, setIncoming] = useState<ReceiptData | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isBack, setIsBack] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const pendingKeyRef = useRef<KeyHandlers | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Vždy ukazuje poslední stav, i mezi rendery (pro flush z event listeneru). Viz Z2/B9.
  const latestStateRef = useRef({ receipt, people, step });
  useEffect(() => { latestStateRef.current = { receipt, people, step }; });

  // Klíč žije jen v localStorage, načte se až v prohlížeči.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setApiKey(window.localStorage.getItem(KEY_STORAGE) || ""); }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);
  useEffect(() => {
    let active = true;
    fetch("/api/analyze-receipt")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json) => { if (active) setServerKey(Boolean(json.serverKey)); })
      .catch(() => { if (active) setServerKey(false); });
    return () => { active = false; };
  }, []);

  const openReceipt = (data: ReceiptData) => {
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return null; });
    setReceipt(data);
    setOnlyOpen(false);
    setNotice(null);
    setIncoming(null);
    setShowAccount(false);
    setShowSettings(false);
    setShowKey(false);
    setShowPhoto(false);
    setIsBack(false);
    setStep("people");
    clearHash();
  };
  // Účtenka z odkazu. Rozdělanou práci nikdy nepřepíše bez zeptání; adresa se čistí až po rozhodnutí.
  const openLink = (current: ReceiptData | null) => {
    if (!isReceiptLink(window.location.hash)) return;
    const link = decodeReceipt(window.location.hash);
    if (!link) {
      setIncoming(null);
      setNotice(BAD_LINK);
      setStep("upload");
      clearHash();
      return;
    }
    const data = fromLink(link);
    if (!current) openReceipt(data);
    else if (sameReceipt(current, data)) {
      setIncoming(null);
      setNotice(null);
      setStep((now) => (now === "upload" ? "people" : now));
      clearHash();
    }
    else setIncoming(data);
  };
  const openLinkRef = useRef(openLink);
  useEffect(() => { openLinkRef.current = openLink; });
  useEffect(() => {
    const onHash = () => openLinkRef.current(latestStateRef.current.receipt);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Z2: obnovení uloženého stavu. Jen v useEffect (hydratace), stejně jako klíč výše.
  // Uložit se smí až po tomto pokusu o načtení (storageReady), jinak by se prázdný
  // počáteční stav přepsal přes uložený (B4).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const stored = loadState();
    if (stored) {
      if (stored.receipt) setReceipt(stored.receipt);
      if (stored.people.length > 0) setPeople(stored.people);
      setStep(stored.receipt ? stored.step : "upload");
    }
    setAccount(loadAccount());
    openLinkRef.current(stored?.receipt ?? null);
    setStorageReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Z2: zápis do localStorage s debounce 400 ms, až po pokusu o načtení.
  useEffect(() => {
    if (!storageReady) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveState({ receipt, people, step });
      saveTimeoutRef.current = null;
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [storageReady, receipt, people, step]);

  // B9: zavření karty nebo přepnutí na pozadí nesmí ztratit poslední (nedokončený) zápis.
  useEffect(() => {
    const flush = () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
      saveState(latestStateRef.current);
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Otevře panel klíče. `handlers.onSaved` pokračuje v přerušené akci s novým klíčem,
  // `handlers.onCancel` se zavolá, když se panel zavře bez uložení.
  const requestKey = (reason: string | null, handlers?: KeyHandlers) => {
    pendingKeyRef.current = handlers ?? null;
    setKeyReason(reason);
    setShowKey(true);
  };
  const closeKey = () => {
    setShowKey(false);
    setKeyReason(null);
    const pending = pendingKeyRef.current;
    pendingKeyRef.current = null;
    pending?.onCancel?.();
  };
  const saveKey = (key: string) => {
    window.localStorage.setItem(KEY_STORAGE, key);
    setApiKey(key);
    setShowKey(false);
    setKeyReason(null);
    const pending = pendingKeyRef.current;
    pendingKeyRef.current = null;
    pending?.onSaved?.(key);
  };
  const removeKey = () => {
    window.localStorage.removeItem(KEY_STORAGE);
    setApiKey("");
    setShowKey(false);
    setKeyReason(null);
    pendingKeyRef.current = null;
  };
  const go = (next: Step) => { setNotice(null); setIsBack(STEPS.indexOf(next) < STEPS.indexOf(step)); setStep(next); };
  const onAccount = (next: Account | null) => { setAccount(next); saveAccount(next); };
  const onAnalysis = (data: ReceiptData, url?: string) => { setReceipt(data); setPreview((old) => { if (old && old !== url) URL.revokeObjectURL(old); return url || null; }); setOnlyOpen(false); go("people"); };
  const onPeople = (next: Person[]) => {
    setPeople(next);
    if (receipt) {
      const ids = new Set(next.map((p) => p.id));
      setReceipt({ ...receipt, items: receipt.items.map((it) => ({ ...it, assignedTo: it.assignedTo.filter((id) => ids.has(id)) })) });
    }
  };
  const reset = () => { if (preview) URL.revokeObjectURL(preview); setReceipt(null); setPreview(null); setPeople(initialPeople()); setOnlyOpen(false); go("upload"); clearState(); };

  const onRate = useCallback((rate: number) => setReceipt((r) => r && { ...r, rate }), []);
  const closeAccount = useCallback(() => setShowAccount(false), []);
  const closeSettings = useCallback(() => setShowSettings(false), []);
  const closePhoto = useCallback(() => setShowPhoto(false), []);

  if (!storageReady) return null;

  const photo = preview && (
    <button type="button" onClick={() => setShowPhoto(true)} className="nav-btn" data-icon aria-label="Fotka účtenky"><ImageIcon className="h-6 w-6" strokeWidth={1.8} /></button>
  );

  return (
    <>
      {(step === "upload" || !receipt) && (
        <HomeScreen
          current={receipt}
          notice={notice}
          apiKey={apiKey}
          serverKey={serverKey}
          onAnalysisComplete={onAnalysis}
          onRequestApiKey={requestKey}
          onContinue={() => go("people")}
          onSettings={() => setShowSettings(true)}
        />
      )}
      {step === "people" && receipt && (
        <PeopleScreen receipt={receipt} people={people} isBack={isBack} photo={photo} onChange={onPeople} onBack={() => go("upload")} onContinue={() => go("assign")} />
      )}
      {step === "assign" && receipt && (
        <ItemsScreen
          receipt={receipt}
          people={people}
          isBack={isBack}
          onlyOpen={onlyOpen}
          photo={photo}
          onOnlyOpen={setOnlyOpen}
          onChange={setReceipt}
          onBack={() => go("people")}
          onContinue={() => { setOnlyOpen(false); go("overview"); }}
        />
      )}
      {step === "overview" && receipt && (
        <BillScreen
          receipt={receipt}
          people={people}
          account={account}
          photo={photo}
          onAccount={() => setShowAccount(true)}
          onRate={onRate}
          onBack={() => go("assign")}
          onFixOpen={() => { setOnlyOpen(receipt.items.some((it) => it.assignedTo.length === 0)); go("assign"); }}
          onReset={reset}
        />
      )}

      {showSettings && (
        <SettingsSheet
          account={account}
          keyState={apiKey ? "Vlastní" : serverKey ? "Není potřeba" : "Přidat"}
          onAccount={() => setShowAccount(true)}
          onKey={() => requestKey(null)}
          onClose={closeSettings}
        />
      )}
      {showAccount && <AccountSheet account={account} onSave={onAccount} onClose={closeAccount} />}
      {showKey && <KeySheet value={apiKey} reason={keyReason} onClose={closeKey} onSave={saveKey} onRemove={removeKey} />}
      {incoming && receipt && (
        <ReplaceSheet current={receipt} onReplace={() => openReceipt(incoming)} onKeep={() => { setIncoming(null); clearHash(); }} />
      )}
      {showPhoto && preview && (
        <Sheet title="Účtenka" onClose={closePhoto}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Vyfocená účtenka" className="mx-auto max-h-[76dvh] rounded-[14px] object-contain" />
        </Sheet>
      )}
    </>
  );
}
