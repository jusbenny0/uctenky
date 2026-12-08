"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Person, ReceiptItem } from "@/types/receipt";
import { cn, formatCurrency, personLabel, personLetter } from "@/lib/utils";
import { StepFooter } from "./StepFooter";

interface ItemAssignerProps {
  items: ReceiptItem[];
  people: Person[];
  currency: string;
  receiptTotal: number;
  onUpdateItems: (items: ReceiptItem[]) => void;
  onContinue: () => void;
}

export function ItemAssigner({ items, people, currency, receiptTotal, onUpdateItems, onContinue }: ItemAssignerProps) {
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const update = (id: string, fn: (it: ReceiptItem) => ReceiptItem) => onUpdateItems(items.map((it) => (it.id === id ? fn(it) : it)));
  const toggle = (id: string, personId: string) =>
    update(id, (it) => ({ ...it, assignedTo: it.assignedTo.includes(personId) ? it.assignedTo.filter((p) => p !== personId) : [...it.assignedTo, personId] }));
  const everyone = (id: string) => update(id, (it) => ({ ...it, assignedTo: people.map((p) => p.id) }));
  const startEdit = (it: ReceiptItem) => { setEditingId(it.id); setEditName(it.name); setEditPrice(String(it.price)); };
  const saveEdit = (id: string) => {
    const price = parseFloat(editPrice.replace(",", "."));
    update(id, (it) => ({ ...it, name: editName.trim() || it.name, price: Number.isFinite(price) && price >= 0 ? Math.round(price * 100) / 100 : it.price }));
    setEditingId(null);
  };
  const addItem = () => {
    const item: ReceiptItem = { id: `item-${crypto.randomUUID()}`, name: "Spropitné", price: 0, quantity: 1, assignedTo: [] };
    onUpdateItems([...items, item]);
    setOnlyOpen(false);
    startEdit(item);
  };

  const open = items.filter((it) => it.assignedTo.length === 0);
  const assignedSum = items.reduce((s, it) => (it.assignedTo.length ? s + it.price : s), 0);
  const visible = onlyOpen ? open : items;

  return (
    <>
      <section className="tape print-in" aria-labelledby="items-title">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <h2 id="items-title" className="wide text-2xl font-extrabold leading-tight sm:text-3xl">Kdo co měl?</h2>
          <label className="num flex min-h-11 cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} className="h-4 w-4 accent-[var(--ink)]" />
            jen nerozdělené ({open.length})
          </label>
        </div>
        <p className="mt-2 text-sm text-ink-soft">Klepněte na lidi u položky. Víc lidí si ji rozdělí rovným dílem.</p>

        <hr className="rule-dash" />

        {visible.length === 0 ? (
          <p className="num py-8 text-center text-sm text-ink-soft">{items.length === 0 ? "Účtenka je prázdná. Přidejte položku." : "Všechno je rozdělené."}</p>
        ) : (
          <ul>
            {visible.map((item) => {
              const n = item.assignedTo.length;
              const isOpen = n === 0;
              const editing = editingId === item.id;
              return (
                <li key={item.id} className="border-b-[1.5px] border-dashed border-rule py-4 last:border-b-0">
                  {editing ? (
                    <form onSubmit={(e) => { e.preventDefault(); saveEdit(item.id); }} className="grid grid-cols-[1fr_7rem] gap-3">
                      <label className="block">
                        <span className="label text-ink-soft">Název</span>
                        <input value={editName} onChange={(e) => setEditName(e.target.value)} className="field" autoFocus />
                      </label>
                      <label className="block">
                        <span className="label text-ink-soft">Cena</span>
                        <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} inputMode="decimal" className="field num text-right" />
                      </label>
                      <div className="col-span-2 flex justify-end gap-2">
                        <button type="button" onClick={() => setEditingId(null)} className="btn-line">Zpět</button>
                        <button type="submit" className="btn-ink">Uložit</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="leader">
                        <span className="min-w-0 font-semibold leading-snug">
                          {item.name}
                          {item.quantity > 1 && <span className="num ml-2 text-xs font-normal text-ink-soft">{item.quantity}×</span>}
                        </span>
                        <span className="fill" />
                        <span className="num shrink-0 font-semibold">{formatCurrency(item.price, currency)}</span>
                      </div>
                      <div className="num mt-0.5 flex min-h-5 items-center justify-between text-xs">
                        {isOpen ? <span className="text-red">nerozděleno</span> : n > 1 ? <span className="text-ink-soft">{n}× po {formatCurrency(item.price / n, currency)}</span> : <span />}
                        <span className="-mr-3 flex">
                          <button type="button" onClick={() => startEdit(item)} className="icon-btn" aria-label={`Upravit ${item.name}`}><Pencil className="h-4 w-4" strokeWidth={2} /></button>
                          <button type="button" onClick={() => onUpdateItems(items.filter((it) => it.id !== item.id))} className="icon-btn" aria-label={`Smazat ${item.name}`}><Trash2 className="h-4 w-4" strokeWidth={2} /></button>
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Kdo měl ${item.name}`}>
                        {people.map((person, index) => (
                          <button key={person.id} type="button" aria-pressed={item.assignedTo.includes(person.id)} onClick={() => toggle(item.id, person.id)} className={cn("tag", !person.name.trim() && "pr-1.5")} aria-label={personLabel(person.name, index)}>
                            <span className="letter" aria-hidden="true">{personLetter(index)}</span>
                            {person.name.trim() && <span className="max-w-[9rem] truncate" aria-hidden="true">{person.name}</span>}
                          </button>
                        ))}
                        {people.length > 2 && n < people.length && (
                          <button type="button" onClick={() => everyone(item.id)} className="link-ink px-2">všichni</button>
                        )}
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" onClick={addItem} className="btn-line mt-4 w-full">
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Přidat položku
        </button>
      </section>

      <StepFooter
        status={
          <>
            <span className={cn(open.length > 0 && "text-pult-ink")}>{open.length > 0 ? `Zbývá ${open.length} z ${items.length}` : "Vše rozděleno"}</span>
            <br />
            {formatCurrency(assignedSum, currency)} / {formatCurrency(receiptTotal, currency)}
          </>
        }
      >
        <button type="button" onClick={onContinue} className="btn-paper">Vyúčtovat</button>
      </StepFooter>
    </>
  );
}
