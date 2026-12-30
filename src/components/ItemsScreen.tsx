"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import type { Person, ReceiptData, ReceiptItem } from "@/types/receipt";
import { cn, formatCurrency, hasCents, keepTogether, personLabel, summarize } from "@/lib/utils";
import { flipSign, isRounding, parsePrice } from "@/lib/price.mjs";
import { Chevron, Screen, Sheet, useIsDesktop, useSheetClose } from "./ui";
import { SideHead } from "./ReceiptSide";

interface ItemsScreenProps {
  receipt: ReceiptData;
  people: Person[];
  isBack: boolean;
  onlyOpen: boolean;
  photo: React.ReactNode;
  onOnlyOpen: (on: boolean) => void;
  onChange: (receipt: ReceiptData) => void;
  onBack: () => void;
  onContinue: () => void;
}

const EVERYONE = "all";

const priceText = (n: number) => String(n).replace(".", ",");

function ItemForm({ item, onSave, onDelete }: { item: ReceiptItem | null; onSave: (name: string, price: number) => void; onDelete: () => void }) {
  const close = useSheetClose();
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item ? priceText(item.price) : "");
  const [bad, setBad] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = parsePrice(price, { negative: true });
        if (value === null) { setBad(true); return; }
        close(() => onSave(name.trim() || item?.name || "Položka", value));
      }}
    >
      <div className="group">
        <label className="row"><span className="row-label w-16">Název</span><input data-autofocus={item ? undefined : true} value={name} onChange={(e) => setName(e.target.value)} placeholder="Spropitné" className="input" autoComplete="off" /></label>
        <div className="row !pr-1"><label className="flex min-w-0 flex-1 items-center gap-3"><span className="row-label w-16">Cena</span><input value={price} onChange={(e) => { setPrice(e.target.value); setBad(false); }} inputMode="decimal" placeholder="0" className="input" autoComplete="off" aria-invalid={bad} /></label>
          <button type="button" className="nav-btn text-[22px]" onClick={() => { setPrice(flipSign(price)); setBad(false); }} aria-label="Změnit znaménko ceny" aria-pressed={/^-/.test(price)}>±</button></div>
      </div>
      {bad && <p role="alert" className="note text-red">Zadejte cenu jako číslo.</p>}
      <button type="submit" className="btn btn-main mt-5">{item ? "Uložit" : "Přidat"}</button>
      {item && <button type="button" onClick={() => close(onDelete)} className="btn btn-red mt-2.5">Smazat položku</button>}
    </form>
  );
}

function TotalForm({ total, onSave }: { total: number; onSave: (total: number) => void }) {
  const close = useSheetClose();
  const [draft, setDraft] = useState(priceText(total));
  const [bad, setBad] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const value = parsePrice(draft); if (value === null) setBad(true); else close(() => onSave(value)); }}>
      <div className="group">
        <label className="row"><span className="row-label">Celkem</span><input data-autofocus value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }} inputMode="decimal" className="input text-right" autoComplete="off" aria-invalid={bad} /></label>
      </div>
      {bad && <p role="alert" className="note text-red">Zadejte částku jako číslo.</p>}
      <button type="submit" className="btn btn-main mt-5">Uložit</button>
    </form>
  );
}

export function ItemsScreen({ receipt, people, isBack, onlyOpen, photo, onOnlyOpen, onChange, onBack, onContinue }: ItemsScreenProps) {
  const desktop = useIsDesktop();
  const [selected, setSelected] = useState<string>(people[0]?.id ?? EVERYONE);
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<{ kind: "item"; item: ReceiptItem | null } | { kind: "total" } | null>(null);

  const { items, currency, total } = receipt;
  const cents = hasCents(items.map((it) => it.price));
  const shareCents = hasCents(items.filter((it) => it.assignedTo.length > 1).map((it) => it.price / it.assignedTo.length));
  const { summaries, assigned } = summarize(receipt, people);
  const active = people.some((p) => p.id === selected) ? selected : EVERYONE;
  const setItems = (next: ReceiptItem[]) => onChange({ ...receipt, items: next });

  const isOn = (item: ReceiptItem) => (active === EVERYONE ? item.assignedTo.length === people.length : item.assignedTo.includes(active));
  const toggle = (item: ReceiptItem) => {
    const on = isOn(item);
    const next = active === EVERYONE
      ? (on ? [] : people.map((p) => p.id))
      : (on ? item.assignedTo.filter((id) => id !== active) : [...item.assignedTo, active]);
    setItems(items.map((it) => (it.id === item.id ? { ...it, assignedTo: next } : it)));
  };

  const open = items.filter((it) => it.assignedTo.length === 0);
  const visible = onlyOpen && !editing ? open : items;

  const itemsHalire = items.reduce((s, it) => s + Math.round(it.price * 100), 0);
  const diffHalire = Math.round(total * 100) - itemsHalire;
  const mismatch = !isRounding(diffHalire);
  const diffText = formatCurrency(Math.abs(diffHalire) / 100, currency);
  const newItem = (name: string, price: number): ReceiptItem => ({ id: `item-${crypto.randomUUID()}`, name, price, quantity: 1, assignedTo: [] });

  const saveItem = (item: ReceiptItem | null, name: string, price: number) => {
    if (item) setItems(items.map((it) => (it.id === item.id ? { ...it, name, price } : it)));
    else { setItems([...items, newItem(name, price)]); onOnlyOpen(false); }
  };

  const totalCents = hasCents(summaries.map((s) => s.total));
  const choices = people.map((p, i) => ({ id: p.id, label: personLabel(p.name, i), total: summaries[i].total as number | null }));
  if (people.length > 1) choices.push({ id: EVERYONE, label: "Všichni", total: null });

  return (
    <Screen
      title={editing ? "Položky" : "Kdo co měl?"}
      isBack={isBack}
      back={{ label: "Lidé", onClick: onBack }}
      actions={
        <>
          {photo}
          <button type="button" onClick={() => setEditing(!editing)} className={cn("nav-btn", editing && "font-semibold")}>{editing ? "Hotovo" : "Upravit"}</button>
        </>
      }
      side={
        <>
          <SideHead receipt={receipt} />
          <div className="border-t border-line pt-2" role="group" aria-label="Člověk">
            {choices.map((c) => (
              <button key={c.id} type="button" aria-pressed={active === c.id} disabled={editing} onClick={() => setSelected(c.id)} className="row disabled:opacity-40">
                <span className={cn("min-w-0 flex-1 truncate", active === c.id && "font-semibold")}>{c.label}</span>
                {c.total !== null && <span className="num">{formatCurrency(c.total, currency, totalCents)}</span>}
              </button>
            ))}
          </div>
        </>
      }
      footer={
        !editing && <button type="button" onClick={onContinue} className="btn btn-main">Vyúčtovat</button>
      }
    >
      {!desktop && !editing && (
        <div className="people" role="group" aria-label="Člověk">
          {choices.map((c) => (
            <button key={c.id} type="button" aria-pressed={active === c.id} onClick={(e) => { setSelected(c.id); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }} className="person torn">
              <span>{c.label}</span>
              {c.total !== null && <span className="num">{formatCurrency(c.total, currency, totalCents)}</span>}
            </button>
          ))}
        </div>
      )}

      {mismatch && (
        <div className="group" role="alert">
          <p className="row text-red">{diffHalire > 0 ? `Na účtence je o ${diffText} víc než v položkách.` : `Položky jsou o ${diffText} vyšší než účtenka.`}</p>
          {diffHalire > 0 && <button type="button" className="row font-medium" onClick={() => setItems([...items, newItem("Spropitné / poplatek", diffHalire / 100)])}>Přidat jako spropitné</button>}
          <button type="button" className="row font-medium" onClick={() => setSheet({ kind: "total" })}>Upravit celkovou částku</button>
        </div>
      )}

      {!editing && items.length > 0 && (
        <div className={cn("flex min-h-11 items-center justify-between pl-4 pr-2", mismatch && "mt-2")}>
          <span className="num text-[15px] text-ink-2" role="status">{open.length > 0 ? `Zbývá ${formatCurrency(itemsHalire / 100 - assigned, currency)}` : "Vše rozdělené"}</span>
          {(onlyOpen || (open.length > 0 && open.length < items.length)) && (
            <button type="button" onClick={() => onOnlyOpen(!onlyOpen)} className="nav-btn text-[15px] font-medium !text-ink">{onlyOpen ? "Zobrazit vše" : `Nerozdělené (${open.length})`}</button>
          )}
        </div>
      )}

      <div className={cn("group", mismatch && editing && "mt-5")} style={{ "--inset": editing ? "16px" : "54px" } as React.CSSProperties}>
        {visible.length === 0 && <p className="row justify-center text-ink-2">{items.length === 0 ? "Žádné položky" : "Vše rozdělené"}</p>}
        <ul>
          {visible.map((item) => {
            const n = item.assignedTo.length;
            const who = people.map((p, i) => ({ id: p.id, label: personLabel(p.name, i) })).filter((p) => item.assignedTo.includes(p.id));
            const whoText = n === people.length && n > 2 ? "Všichni" : who.map((w) => w.label).join(", ");
            const name = keepTogether(item.quantity > 1 ? `${item.quantity}× ${item.name}` : item.name);
            if (editing) {
              return (
                <li key={item.id}>
                  <button type="button" className="row min-h-[60px]" onClick={() => setSheet({ kind: "item", item })}>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
                    <span className="num text-ink-2">{formatCurrency(item.price, currency, cents)}</span>
                    <Chevron />
                  </button>
                </li>
              );
            }
            return (
              <li key={item.id}>
                <button type="button" role="checkbox" aria-checked={isOn(item)} className="row min-h-[60px]" onClick={() => toggle(item)} aria-label={`${name}, ${formatCurrency(item.price, currency)}, ${n ? who.map((w) => w.label).join(", ") : "nerozděleno"}`}>
                  <span className="check"><Check className="h-4 w-4" strokeWidth={3.2} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug [overflow-wrap:anywhere]">{name}</span>
                    {n > 0 && <span className="mt-0.5 block text-[15px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{whoText}</span>}
                  </span>
                  <span className="text-right">
                    <span className="num block leading-snug">{formatCurrency(item.price, currency, cents)}</span>
                    {n > 1 && <span className="num mt-0.5 block text-[15px] leading-snug text-ink-2">po {formatCurrency(item.price / n, currency, shareCents)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!onlyOpen && (
          <button type="button" className="row font-medium before:absolute before:left-[var(--inset)] before:right-0 before:top-0 before:border-t before:border-line" onClick={() => setSheet({ kind: "item", item: null })}>
            <Plus className={cn("h-[22px] w-[22px] flex-none", !editing && "mx-0.5")} strokeWidth={2.1} aria-hidden="true" /> Přidat položku
          </button>
        )}
      </div>

      {editing && (
        <div className="group mt-5">
          <button type="button" className="row" onClick={() => setSheet({ kind: "total" })}><span>Celkem na účtence</span><span className="row-value num">{formatCurrency(total, currency)}</span><Chevron /></button>
        </div>
      )}

      {sheet && (
        <Sheet title={sheet.kind === "total" ? "Celkem na účtence" : sheet.item ? "Upravit položku" : "Nová položka"} onClose={() => setSheet(null)}>
          {sheet.kind === "total"
            ? <TotalForm total={total} onSave={(value) => onChange({ ...receipt, total: value })} />
            : <ItemForm item={sheet.item} onSave={(name, price) => saveItem(sheet.item, name, price)} onDelete={() => setItems(items.filter((it) => it.id !== sheet.item?.id))} />}
        </Sheet>
      )}
    </Screen>
  );
}
