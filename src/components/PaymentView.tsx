"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { formatAccount } from "@/lib/account.mjs";
import { decodePayment } from "@/lib/pay-link.mjs";
import { buildSpayd } from "@/lib/spayd.mjs";
import { renderQrPng } from "@/lib/share-image";
import { download, share, useCanShareFiles } from "@/lib/share";
import { formatCurrency } from "@/lib/utils";
import { CopyRow } from "./ui";

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

/** Stránka pro toho, kdo má platit. Údaje bere jen z části adresy za `#`, na server nejdou. */
export function PaymentView() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => null);
  const payment = useMemo(() => (hash === null ? null : decodePayment(hash)), [hash]);
  const spayd = payment && buildSpayd(payment);
  const canShareFiles = useCanShareFiles();
  const [qr, setQr] = useState<{ blob: Blob; url: string } | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!spayd) return;
    let url: string | null = null;
    let active = true;
    renderQrPng(spayd).then((blob) => { if (active) { url = URL.createObjectURL(blob); setQr({ blob, url }); } }, () => {});
    return () => { active = false; setQr(null); if (url) URL.revokeObjectURL(url); };
  }, [spayd]);

  if (hash === null) return null;
  if (!payment) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[460px] flex-col items-center justify-center px-6 text-center">
        <h1 className="text-[22px] font-bold tracking-tight">Odkaz není celý</h1>
        <p className="mt-2 text-ink-2">Nechte si ho poslat znovu.</p>
      </main>
    );
  }

  const save = async () => {
    if (!qr) return;
    if (canShareFiles && window.matchMedia("(pointer: coarse)").matches && (await share({ files: [new File([qr.blob], "qr-platba.png", { type: "image/png" })] }))) return;
    download(qr.blob, "qr-platba.png");
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const amount = `${Math.floor(payment.halire / 100)},${String(payment.halire % 100).padStart(2, "0")}`;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[460px] flex-col justify-center px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(28px,env(safe-area-inset-top))]">
      <header className="px-2 pb-6 text-center">
        <p className="text-ink-2 [overflow-wrap:anywhere]">{payment.store || "Platba"}</p>
        <h1 className="num mt-1 text-[clamp(34px,13vw,52px)] font-bold leading-tight tracking-tight">{formatCurrency(payment.halire / 100, payment.currency)}</h1>
      </header>
      {spayd && (
        <div className="mx-auto mb-5 grid aspect-square w-full max-w-[264px] place-items-center overflow-hidden rounded-[20px] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr.url} alt="QR Platba" className="h-full w-full" />}
        </div>
      )}
      <div className="group">
        <CopyRow label="Číslo účtu" value={formatAccount(payment.iban)} />
        <CopyRow label="Částka" value={formatCurrency(payment.halire / 100, payment.currency)} copy={amount} />
        {payment.message && <CopyRow label="Zpráva" value={payment.message} />}
        {payment.payee && <div className="row"><span className="min-w-0"><span className="block text-[13px] text-ink-2">Příjemce</span><span className="block [overflow-wrap:anywhere]">{payment.payee}</span></span></div>}
      </div>
      {spayd && (
        <button type="button" className="btn btn-blue mt-5" onClick={save} disabled={!qr}>
          {saved ? <><Check className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" /> Uloženo</> : "Uložit QR kód"}
        </button>
      )}
    </main>
  );
}
