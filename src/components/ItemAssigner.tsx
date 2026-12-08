"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCheck,
  AlertCircle,
  ArrowRight,
  Plus,
  Trash2,
  Edit2,
  Users,
} from "lucide-react";
import { ReceiptItem, Person } from "@/types/receipt";
import { formatCurrency, getPersonColor } from "@/lib/utils";

interface ItemAssignerProps {
  items: ReceiptItem[];
  people: Person[];
  currency: string;
  receiptTotal: number;
  onUpdateItems: (items: ReceiptItem[]) => void;
  onContinue: () => void;
}

export const ItemAssigner: React.FC<ItemAssignerProps> = ({
  items,
  people,
  currency,
  receiptTotal,
  onUpdateItems,
  onContinue,
}) => {
  const [filter, setFilter] = useState<"all" | "unassigned" | "assigned">("all");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const toggleAssignPerson = (itemId: string, personId: string) => {
    onUpdateItems(
      items.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedTo.includes(personId);
        const newAssigned = exists
          ? item.assignedTo.filter((id) => id !== personId)
          : [...item.assignedTo, personId];
        return { ...item, assignedTo: newAssigned };
      })
    );
  };

  const assignToAll = (itemId: string) => {
    const allPersonIds = people.map((p) => p.id);
    onUpdateItems(
      items.map((item) =>
        item.id === itemId ? { ...item, assignedTo: allPersonIds } : item
      )
    );
  };

  const clearAssignment = (itemId: string) => {
    onUpdateItems(
      items.map((item) =>
        item.id === itemId ? { ...item, assignedTo: [] } : item
      )
    );
  };

  const handleAddNewItem = () => {
    const newItem: ReceiptItem = {
      id: `item-${crypto.randomUUID()}`,
      name: "Spropitné / Jiné",
      price: 50,
      quantity: 1,
      assignedTo: [],
    };
    onUpdateItems([...items, newItem]);
    startEditing(newItem);
  };

  const handleDeleteItem = (itemId: string) => {
    onUpdateItems(items.filter((it) => it.id !== itemId));
  };

  const startEditing = (item: ReceiptItem) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditPrice(item.price.toString());
  };

  const saveEditing = (itemId: string) => {
    const parsedPrice = parseFloat(editPrice) || 0;
    onUpdateItems(
      items.map((it) =>
        it.id === itemId
          ? { ...it, name: editName.trim() || it.name, price: parsedPrice }
          : it
      )
    );
    setEditingItemId(null);
  };

  const assignedCount = items.filter((it) => it.assignedTo.length > 0).length;
  const unassignedCount = items.length - assignedCount;

  // Compute currently assigned amount
  const assignedSum = items.reduce((acc, it) => {
    return it.assignedTo.length > 0 ? acc + it.price : acc;
  }, 0);

  const filteredItems = items.filter((item) => {
    if (filter === "unassigned") return item.assignedTo.length === 0;
    if (filter === "assigned") return item.assignedTo.length > 0;
    return true;
  });

  return (
    <div className="w-full space-y-3 pb-28">
      {/* Mobile Top Controls & Filter Bar */}
      <div className="bg-[var(--surface)] rounded-2xl p-3.5 border border-[var(--line)] shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar flex-1">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap touch-manipulation ${
                filter === "all"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
              }`}
            >
              Vše ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unassigned")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap touch-manipulation ${
                filter === "unassigned"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
              }`}
            >
              Nerozdělené ({unassignedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("assigned")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap touch-manipulation ${
                filter === "assigned"
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "bg-[var(--surface-muted)] text-[var(--ink-muted)]"
              }`}
            >
              Rozdělené ({assignedCount})
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddNewItem}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[var(--accent)] bg-[var(--accent-soft)] rounded-xl border border-[var(--line-strong)] flex-shrink-0 touch-manipulation"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Přidat</span>
          </button>
        </div>

        <p className="text-[11px] text-[var(--ink-muted)] px-0.5">
          💡 Klepnutím na jméno přiřadíte položku. Pokud vyberete více lidí, částka se automaticky rozdělí.
        </p>
      </div>

      {/* Items List */}
      <div className="space-y-2.5">
        {filteredItems.length === 0 ? (
          <div className="text-center py-10 bg-[var(--surface)] rounded-[var(--radius-card)] border border-[var(--line)] p-4">
            <p className="text-xs text-[var(--ink-muted)]">Žádné položky v tomto filtru.</p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const isAssigned = item.assignedTo.length > 0;
            const splitCount = item.assignedTo.length;
            const splitPrice = splitCount > 0 ? item.price / splitCount : item.price;
            const isEditing = editingItemId === item.id;

            return (
              <div
                key={item.id}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  isAssigned
                    ? "bg-[var(--surface)] border-gray-200/90 dark:border-zinc-800 shadow-sm"
                    : "bg-[var(--warning-soft)] border-[#e8c48f]"
                }`}
              >
                {/* Header: Name + Price */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    {isEditing ? (
                      <div className="space-y-2 mb-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-base rounded-xl border border-[var(--line-strong)] bg-white dark:bg-zinc-800 text-[var(--ink)] font-semibold"
                          placeholder="Název položky"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="w-28 px-2.5 py-1.5 text-base rounded-xl border border-[var(--line-strong)] bg-white dark:bg-zinc-800 text-[var(--ink)] font-semibold"
                            placeholder="Cena"
                          />
                          <span className="text-xs text-[var(--ink-muted)] font-bold">{currency}</span>
                          <button
                            type="button"
                            onClick={() => saveEditing(item.id)}
                            className="ml-auto px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
                          >
                            Uložit
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[var(--ink)] text-sm sm:text-base leading-tight">
                            {item.name}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-gray-600 dark:text-zinc-300 font-bold">
                              {item.quantity}x
                            </span>
                          )}
                        </div>

                        {splitCount > 1 && (
                          <p className="text-[11px] text-[var(--accent)] font-bold mt-0.5">
                            Rozděleno ({splitCount}x): {formatCurrency(splitPrice, currency)} / os.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Price & Edit actions */}
                  <div className="text-right flex flex-col items-end flex-shrink-0">
                    <span className="font-black text-[var(--ink)] text-base">
                      {formatCurrency(item.price, currency)}
                    </span>
                    {!isEditing && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="text-[var(--ink-muted)] hover:text-blue-600 p-1 rounded-lg"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-[var(--ink-muted)] hover:text-red-500 p-1 rounded-lg"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* People selection chips (Thumb-optimized mobile tap targets) */}
                <div className="mt-2.5 pt-2.5 border-t border-[var(--line)]/80">
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {people.map((person, pIdx) => {
                      const isSelected = item.assignedTo.includes(person.id);
                      const colorInfo = getPersonColor(pIdx);

                      return (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => toggleAssignPerson(item.id, person.id)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 touch-manipulation ${
                            isSelected
                              ? `${colorInfo.activeBtn} shadow-sm ring-2 ring-offset-1 ring-[var(--accent)]/20`
                              : "bg-[var(--surface-muted)] text-[var(--ink)] active:bg-gray-200"
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-zinc-600" />
                          )}
                          <span>{person.name}</span>
                        </button>
                      );
                    })}

                    {/* Quick shortcuts */}
                    <div className="ml-auto flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => assignToAll(item.id)}
                        className="text-[var(--ink-muted)] hover:text-blue-600 font-semibold px-1.5 py-1 rounded touch-manipulation"
                      >
                        Všichni
                      </button>
                      {isAssigned && (
                        <button
                          type="button"
                          onClick={() => clearAssignment(item.id)}
                          className="text-red-500 font-semibold px-1.5 py-1 rounded touch-manipulation"
                        >
                          Zrušit
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Bottom Floating Bar (Thumb-accessible everywhere) */}
      <div className="fixed bottom-0 left-0 right-0 p-3 bg-[var(--surface)]/95 backdrop-blur-md border-t border-[var(--line)] z-40 shadow-lg">
        <div className="max-w-md mx-auto flex items-center justify-between gap-3">
          <div className="leading-tight">
            <p className="text-[11px] text-[var(--ink-muted)]">
              {unassignedCount === 0 ? (
                <span className="text-[var(--accent)] font-bold flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" /> Vše rozděleno
                </span>
              ) : (
                <span className="text-[var(--warning)] font-bold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Zbývá {unassignedCount} {unassignedCount === 1 ? "položka" : "položky"}
                </span>
              )}
            </p>
            <p className="text-xs font-black text-[var(--ink)]">
              {formatCurrency(assignedSum, currency)} / {formatCurrency(receiptTotal, currency)}
            </p>
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="flex items-center gap-2 py-3.5 px-5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-strong)] active:bg-[var(--accent-strong)] text-white font-bold text-sm shadow-md shadow-[var(--accent)]/20 active:scale-[0.98] transition-all touch-manipulation flex-shrink-0"
          >
            <span>Vyúčtování</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
