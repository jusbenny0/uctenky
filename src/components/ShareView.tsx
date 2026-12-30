"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { buildSpayd } from "@/lib/spayd.mjs";
import { encodePayment } from "@/lib/pay-link.mjs";
import { renderPartyPng, renderPersonPng } from "@/lib/share-image";
import { download, share, slug, useCanShareFiles } from "@/lib/share";
import { personLabel, summarize } from "@/lib/utils";
import { AccountRow, copyText } from "./ui";

interface ShareViewProps {
  receipt: ReceiptData;
  people: Person[];
  /** Pořadí člověka; -1 je celá parta. */
  index: number;
  account: Account | null;
  issue: string | null;
  onAccount: () => void;
}

/** Ukáže přesně ten obrázek, který odejde, a pod ním způsoby, jak ho poslat. */
export function ShareView({ receipt, people, index, account, issue, onAccount }: ShareViewProps) {
  const canShareFiles = useCanShareFiles();
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<"image" | "copy" | "link" | null>(null);

  const isPerson = index >= 0;
  const name = isPerson ? personLabel(people[index].name, index) : "";
  const store = receipt.storeName || "Účtenka";

  const payment = useMemo(() => {
    if (!isPerson || !account) return null;
    const halire = Math.round(summarize(receipt, people).summaries[index].total * 100);
    if (halire <= 0) return null;
    return { iban: account.iban, halire, currency: receipt.currency, message: `${store.slice(0, 57 - name.length)} - ${name}`, payee: account.name, store };
  }, [isPerson, account, receipt, people, index, store, name]);

  // Obrázek se kreslí předem, aby se sdílení otevřelo hned po klepnutí (Safari jinak odmítne).
  useEffect(() => {
    let url: string | null = null;
    let active = true;
    const job = isPerson
      ? renderPersonPng({ receipt, people, index, account, spayd: payment && buildSpayd(payment) })
      : renderPartyPng({ receipt, people, account });
    job.then(
      (blob) => { if (active) { url = URL.createObjectURL(blob); setFailed(false); setImage({ blob, url }); } },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [isPerson, receipt, people, index, account, payment]);

  const flash = (what: "image" | "copy" | "link") => { setDone(what); setTimeout(() => setDone(null), 1800); };
  const fileName = `${slug(isPerson ? `${store} ${name}` : store)}.png`;

  const sendImage = async () => {
    if (!image) return;
    if (canShareFiles && (await share({ files: [new File([image.blob], fileName, { type: "image/png" })] }))) return;
    download(image.blob, fileName);
    flash("image");
  };
  const copyImage = async () => {
    if (!image) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image.blob })]);
      flash("copy");
    } catch {
      download(image.blob, fileName);
      flash("image");
    }
  };
  const sendLink = async () => {
    if (!payment) return;
    const url = `${window.location.origin}/platba#${encodePayment(payment)}`;
    if (canShareFiles && (await share({ url }))) return;
    if (await copyText(url)) flash("link");
  };

  const label = (what: typeof done, text: string, ok: string) => (done === what ? <><Check className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" /> {ok}</> : text);

  return (
    <div>
      {issue && <p role="status" className="mb-3 flex items-center justify-center gap-2 text-[15px] text-red"><CircleAlert className="h-[18px] w-[18px] flex-none" strokeWidth={2.2} aria-hidden="true" /> {issue}</p>}
      <div className="grid min-h-60 place-items-center">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt={isPerson ? `Vyúčtování: ${name}` : "Vyúčtování pro celou partu"} className="h-auto max-h-[56dvh] w-auto max-w-full rounded-[18px] ring-1 ring-line lg:max-h-[62dvh]" />
        ) : failed ? <p className="text-red">Obrázek se nepovedlo vytvořit.</p> : <span className="spinner" aria-label="Připravuji obrázek" />}
      </div>

      <div className="sticky bottom-0 mt-4 space-y-2.5 bg-bg pt-1">
        {!account && (
          <div className="group"><AccountRow account={null} onClick={onAccount} /></div>
        )}
        <button type="button" className="btn btn-blue" onClick={sendImage} disabled={!image}>{label("image", canShareFiles ? "Poslat obrázek" : "Stáhnout obrázek", "Staženo")}</button>
        <div className="flex gap-2.5 empty:hidden">
          {!canShareFiles && <button type="button" className="btn btn-gray !px-3" onClick={copyImage} disabled={!image}>{label("copy", "Kopírovat obrázek", "Zkopírováno")}</button>}
          {payment && <button type="button" className="btn btn-gray !px-3" onClick={sendLink}>{label("link", canShareFiles ? "Poslat odkaz na platbu" : "Kopírovat odkaz", "Zkopírováno")}</button>}
        </div>
      </div>
    </div>
  );
}
