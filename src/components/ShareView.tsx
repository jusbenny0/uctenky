"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, CircleAlert } from "lucide-react";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { buildSpayd, isCzk } from "@/lib/spayd.mjs";
import { encodePayment } from "@/lib/pay-link.mjs";
import { renderedFor } from "@/lib/rendered.mjs";
import { renderPartyPng, renderPersonPng } from "@/lib/share-image";
import { download, share, slug, useCanShareFiles } from "@/lib/share";
import { formatCurrency, hasCents, keepTogether, payHalire, personLabel, summarize } from "@/lib/utils";
import { AccountRow, copyText } from "./ui";
import { RateRow } from "./Rate";

interface ShareViewProps {
  receipt: ReceiptData;
  people: Person[];
  /** Pořadí člověka; -1 je celá parta. */
  index: number;
  account: Account | null;
  issue: string | null;
  onAccount: () => void;
  /** Kurz cizí měny se teprve zjišťuje; obrázek na něj počká. */
  rateLoading: boolean;
  onRate: () => void;
}

/** Ukáže přesně ten obrázek, který odejde, a pod ním způsoby, jak ho poslat. */
export function ShareView({ receipt, people, index, account, issue, onAccount, rateLoading, onRate }: ShareViewProps) {
  const canShareFiles = useCanShareFiles();
  const [done, setDone] = useState<"image" | "copy" | "link" | null>(null);

  const isPerson = index >= 0;
  const name = isPerson ? personLabel(people[index].name, index) : "";
  const store = receipt.storeName || "Účtenka";

  const shares = isPerson ? summarize(receipt, people).summaries[index].items : [];
  const cents = hasCents(shares.map((s) => s.sharePrice));

  const payment = useMemo(() => {
    if (!isPerson || !account) return null;
    const halire = payHalire(summarize(receipt, people).summaries[index].total, receipt);
    if (halire === null || halire <= 0) return null;
    return { iban: account.iban, halire, currency: isCzk(receipt.currency) ? receipt.currency : "Kč", message: `${store.slice(0, 57 - name.length)} - ${name}`, payee: account.name, store };
  }, [isPerson, account, receipt, people, index, store, name]);

  // Obrázek se kreslí předem, aby se sdílení otevřelo hned po klepnutí (Safari jinak odmítne).
  const request = useMemo(() => ({ receipt, people, index, account, payment }), [receipt, people, index, account, payment]);
  const [last, setLast] = useState<{ request: typeof request; result: { blob: Blob; url: string } | null } | null>(null);
  const { image, failed } = renderedFor(last, request);
  useEffect(() => {
    if (rateLoading) return;
    const { payment: pay, ...rest } = request;
    let url: string | null = null;
    let active = true;
    const job = rest.index >= 0 ? renderPersonPng({ ...rest, spayd: pay && buildSpayd(pay) }) : renderPartyPng(rest);
    job.then(
      (blob) => { if (active) { url = URL.createObjectURL(blob); setLast({ request, result: { blob, url } }); } },
      () => { if (active) setLast({ request, result: null }); },
    );
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [request, rateLoading]);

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
          <img src={image.url} alt={isPerson ? `Vyúčtování: ${name}` : "Vyúčtování pro celou partu"} className="preview h-auto max-h-[58dvh] w-auto max-w-full rounded-[18px] lg:max-h-[66dvh]" />
        ) : failed ? <p className="text-red">Obrázek se nepovedlo vytvořit.</p> : <span className="spinner" aria-label="Připravuji obrázek" />}
      </div>

      {shares.length > 0 && (
        <ul className="group mt-4" aria-label="Položky">
          {shares.map(({ item, sharePrice, splitCount }) => (
            <li key={item.id}>
              <div className="row">
                <span className="min-w-0 flex-1 [overflow-wrap:break-word]">{keepTogether(item.name)}{splitCount > 1 && <span className="text-ink-2"> 1/{splitCount}</span>}</span>
                <span className="num">{formatCurrency(sharePrice, receipt.currency, cents)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="dock mt-4 space-y-2.5">
        {isPerson && !isCzk(receipt.currency) && !receipt.rate && !rateLoading && (
          <div className="group"><RateRow receipt={receipt} loading={false} onClick={onRate} /></div>
        )}
        {!account && (
          <div className="group"><AccountRow account={null} onClick={onAccount} /></div>
        )}
        <button type="button" className="btn btn-main" onClick={sendImage} disabled={!image}>{label("image", canShareFiles ? "Poslat obrázek" : "Stáhnout obrázek", "Staženo")}</button>
        <div className="flex gap-2.5 empty:hidden">
          {!canShareFiles && <button type="button" className="btn btn-gray !px-3" onClick={copyImage} disabled={!image}>{label("copy", "Kopírovat obrázek", "Zkopírováno")}</button>}
          {payment && <button type="button" className="btn btn-gray !px-3" onClick={sendLink}>{label("link", canShareFiles ? "Poslat odkaz na platbu" : "Kopírovat odkaz", "Zkopírováno")}</button>}
        </div>
      </div>
    </div>
  );
}
