"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import type { Account } from "@/types/receipt";
import { formatAccount } from "@/lib/account.mjs";

const DESKTOP = "(min-width: 1024px)";
const subscribeDesktop = (cb: () => void) => {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
export const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => false);

const subscribeScroll = (cb: () => void) => {
  window.addEventListener("scroll", cb, { passive: true });
  return () => window.removeEventListener("scroll", cb);
};
const useScrolled = () => useSyncExternalStore(subscribeScroll, () => window.scrollY > 40, () => false);

interface ScreenProps {
  title: string;
  /** Velký nadpis; když chybí, použije se `title`. */
  heading?: ReactNode;
  back?: { label: string; onClick: () => void };
  actions?: ReactNode;
  side?: ReactNode;
  footer?: ReactNode;
  isBack?: boolean;
  /** Na počítači užší sloupec, pro obrazovky s jedinou věcí. */
  narrow?: boolean;
  children: ReactNode;
}

export function Screen({ title, heading, back, actions, side, footer, isBack, narrow, children }: ScreenProps) {
  const scrolled = useScrolled();
  return (
    <div className="screen" data-side={Boolean(side)}>
      {side && <aside className="side">{side}</aside>}
      <div className="pane" data-narrow={narrow}>
        <header className="nav" data-scrolled={scrolled}>
          <div className="min-w-0">
            {back && (
              <button type="button" onClick={back.onClick} className="nav-btn" data-icon aria-label={`Zpět: ${back.label}`}>
                <ChevronLeft className="-ml-0.5 h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="nav-title" aria-hidden="true">{title}</p>
          <div className="flex justify-end gap-2">{actions}</div>
        </header>
        <main className="content enter" data-back={isBack}>
          {heading !== null && <div className="head">{heading ?? <h1 className="title">{title}</h1>}</div>}
          {children}
        </main>
        {footer && <div className="foot"><div className="foot-in">{footer}</div></div>}
      </div>
    </div>
  );
}

const SheetClose = createContext<(after?: () => void) => void>((after) => after?.());
/** Zavře list i s animací. `after` běží před `onClose`, aby uložení nevypadalo jako zrušení. */
export const useSheetClose = () => useContext(SheetClose);

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ y: number; at: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    // Dialog zmizí ze stránky bez close(), prohlížeč by proto fokus na řádek sám nevrátil.
    return () => { if (opener instanceof HTMLElement) setTimeout(() => { if (opener.isConnected && (!document.activeElement || document.activeElement === document.body)) opener.focus({ preventScroll: true }); }); };
  }, []);

  // Klávesnice na iPhonu stránku nezmenší, list se nad ni musí zvednout sám.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const lift = () => {
      const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (ref.current) ref.current.style.marginBottom = hidden > 60 && vv.scale === 1 && !window.matchMedia(DESKTOP).matches ? `${hidden}px` : "";
    };
    vv.addEventListener("resize", lift);
    vv.addEventListener("scroll", lift);
    return () => { vv.removeEventListener("resize", lift); vv.removeEventListener("scroll", lift); };
  }, []);

  const close = useCallback((after?: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setTimeout(() => { after?.(); onClose(); }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
  }, [onClose]);

  const move = (e: React.PointerEvent) => {
    if (drag.current) ref.current?.style.setProperty("--drag", `${Math.max(0, e.clientY - drag.current.y)}px`);
  };
  const release = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y;
    const speed = dy / Math.max(1, e.timeStamp - drag.current.at);
    drag.current = null;
    if (dy > 120 || (dy > 30 && speed > 0.5)) close();
    else ref.current?.style.removeProperty("--drag");
  };

  return (
    <dialog
      ref={ref}
      className="sheet"
      data-closing={closing}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div
        className="sheet-head"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button") || window.matchMedia(DESKTOP).matches) return;
          drag.current = { y: e.clientY, at: e.timeStamp };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span />
        <h2 className="truncate text-center font-semibold">{title}</h2>
        <button type="button" onClick={() => close()} className="sheet-close" aria-label="Zavřít"><span><X className="h-[18px] w-[18px]" strokeWidth={2.5} /></span></button>
      </div>
      <div className="sheet-body"><SheetClose.Provider value={close}>{children}</SheetClose.Provider></div>
    </dialog>
  );
}

export const Chevron = () => <ChevronRight className="chevron -mr-1 h-5 w-5 flex-none text-ink-2 opacity-60" strokeWidth={2.2} aria-hidden="true" />;

/** Řádek s číslem účtu: prázdný nabídne přidání, vyplněný ukáže číslo na vlastní řádce, aby se nelámalo. */
export function AccountRow({ account, onClick }: { account: Account | null; onClick: () => void }) {
  return (
    <button type="button" className="row" onClick={onClick}>
      {account ? (
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] text-ink-2">Číslo účtu</span>
          <span className="block tabular-nums [overflow-wrap:anywhere]">{formatAccount(account.iban)}</span>
        </span>
      ) : <><span className="flex-1">Číslo účtu</span><span className="font-semibold">Přidat</span></>}
      <Chevron />
    </button>
  );
}

/** Řádek, který po klepnutí zkopíruje svou hodnotu. */
export function CopyRow({ label, value, copy }: { label: string; value: string; copy?: string }) {
  const [done, setDone] = useState(false);
  const onCopy = async () => {
    if (!(await copyText(copy ?? value))) return;
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button type="button" className="row" onClick={onCopy} aria-label={`Zkopírovat: ${label}, ${value}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-ink-2">{label}</span>
        <span className="block tabular-nums [overflow-wrap:anywhere]">{value}</span>
      </span>
      <span className="flex-none text-ink-2" role="status" aria-label={done ? "Zkopírováno" : undefined}>
        {done ? <Check className="h-5 w-5" strokeWidth={2.4} /> : <Copy className="h-5 w-5" strokeWidth={1.9} />}
      </span>
    </button>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
