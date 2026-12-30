import type { Account, Person, ReceiptData, ReceiptItem, Step } from "@/types/receipt";
import { isValidIban } from "@/lib/account.mjs";
import { isRate } from "@/lib/currency.mjs";

// Z2: stav přežije refresh. Klíč a tvar podle docs/PLAN-2026-12-09.md.
const KEY = "uctenky:v1";
const VERSION = 1;
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // A4: uložený stav vyprší po 24 h
const STEP_IDS: Step[] = ["upload", "people", "assign", "overview"];

export interface StoredState {
  v: number;
  savedAt: number;
  receipt: ReceiptData | null;
  people: Person[];
  step: Step;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPerson(value: unknown): value is Person {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && typeof v.name === "string";
}

function isReceiptItem(value: unknown): value is ReceiptItem {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    isFiniteNumber(v.price) &&
    isFiniteNumber(v.quantity) &&
    Array.isArray(v.assignedTo) &&
    v.assignedTo.every((id) => typeof id === "string")
  );
}

function isReceipt(value: unknown): value is ReceiptData {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.items) &&
    v.items.every(isReceiptItem) &&
    isFiniteNumber(v.total) &&
    typeof v.currency === "string" &&
    (v.storeName === undefined || typeof v.storeName === "string") &&
    (v.date === undefined || typeof v.date === "string")
  );
}

function isStep(value: unknown): value is Step {
  return typeof value === "string" && (STEP_IDS as string[]).includes(value);
}

function isStoredState(value: unknown): value is StoredState {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (v.v !== VERSION) return false;
  if (!isFiniteNumber(v.savedAt)) return false;
  if (Date.now() - v.savedAt > MAX_AGE_MS) return false;
  if (v.receipt !== null && !isReceipt(v.receipt)) return false;
  if (!Array.isArray(v.people) || !v.people.every(isPerson)) return false;
  if (!isStep(v.step)) return false;
  return true;
}

/**
 * Načte uložený stav z localStorage. Vrátí null, když chybí, je poškozený,
 * má špatný tvar, špatnou verzi nebo je starší 24 h (B4, A4).
 * Volat jen z `useEffect` po mountu, nikdy při prvním renderu (hydratace).
 */
export function loadState(): StoredState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isStoredState(parsed)) return null;
    // Kurz je navíc: poškozený se zahodí, účtenka zůstane.
    if (parsed.receipt && !isRate(parsed.receipt.rate)) delete parsed.receipt.rate;
    return parsed;
  } catch {
    return null;
  }
}

/** Uloží stav do localStorage. Volá se s debounce, viz Z2/B4/B9. */
export function saveState(state: { receipt: ReceiptData | null; people: Person[]; step: Step }): void {
  if (typeof window === "undefined") return;
  const payload: StoredState = { v: VERSION, savedAt: Date.now(), ...state };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    // localStorage plný nebo nedostupný (privátní režim) - uložení se jen přeskočí.
  }
}

/** Smaže uložený stav, např. při „Nový nákup“. */
export function clearState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignorováno
  }
}

// Účet má vlastní klíč: na rozdíl od rozdělané účtenky nevyprší a „Nový účet“ ho nesmaže.
const ACCOUNT_KEY = "uctenky:ucet:v1";

export function loadAccount(): Account | null {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(ACCOUNT_KEY) || "null");
    if (!v || typeof v !== "object") return null;
    const { iban, name } = v as Record<string, unknown>;
    return isValidIban(iban) && typeof name === "string" ? { iban, name } : null;
  } catch {
    return null;
  }
}

export function saveAccount(account: Account | null): void {
  try {
    if (account) window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    else window.localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // Bez úložiště účet vydrží jen do zavření stránky.
  }
}
