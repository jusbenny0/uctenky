import { encode } from "uqr";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { formatAccount } from "@/lib/account.mjs";
import { formatCurrency, formatDate, hasCents, payHalire, personLabel, plural, summarize } from "@/lib/utils";
import { rateNote } from "@/lib/currency.mjs";
import { isCzk } from "@/lib/spayd.mjs";

/**
 * Obrázky ke sdílení: účtenka z tiskárny, která visí z horní hrany jako v logu.
 * Vždy světlé, aby šel QR přečíst a obrázek vypadal u všech stejně.
 * Kreslí se dvakrát: poprvé jen na změření výšky, podruhé doopravdy.
 */
const W = 1080;
const PAPER_X = 60;
const PAPER_W = W - 2 * PAPER_X;
const X = PAPER_X + 64;
const RIGHT = W - X;
const INNER = RIGHT - X;
const TEETH = 16;
const TOOTH = PAPER_W / TEETH;
const QR_TARGET = 560;
const MAX_ITEMS = 12;

const BRAND = "#ff5b1f";
const PAPER = "#ffffff";
const INK = "#17140f";
const SOFT = "#66635d";
const RED = "#b80d38";
const MONO = "Martian Mono Variable";

type Ctx = CanvasRenderingContext2D;

function fit(ctx: Ctx, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(chars.slice(0, mid).join("").trimEnd() + "…").width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return chars.slice(0, lo).join("").trimEnd() + "…";
}

/** QR vždy z celých bodů a s bílým okrajem 4 moduly, jinak ho čtečky po zmenšení ztrácejí. */
function drawQr(ctx: Ctx, text: string, centerX: number, top: number, target: number, draw: boolean): number {
  const { data, size } = encode(text, { ecc: "M", border: 4 });
  const dot = Math.max(8, Math.floor(target / size));
  const side = size * dot;
  if (draw) {
    const left = Math.round(centerX - side / 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, top, side, side);
    ctx.fillStyle = "#000000";
    data.forEach((line, y) => line.forEach((on, x) => { if (on) ctx.fillRect(left + x * dot, top + y * dot, dot, dot); }));
  }
  return side;
}

class Pen {
  constructor(readonly ctx: Ctx, readonly draw: boolean) {}

  private font(px: number, weight: number) {
    this.ctx.font = `${weight} ${px}px "${MONO}", ui-monospace, monospace`;
    this.ctx.letterSpacing = `${(-px * (px > 60 ? 0.07 : 0.035)).toFixed(2)}px`;
  }

  /** Napíše text, při nedostatku místa zmenší písmo až na `min` a pak zkrátí. Vrací šířku. */
  text(s: string, x: number, y: number, size: number, o: { weight?: number; color?: string; align?: CanvasTextAlign; max?: number; min?: number } = {}): number {
    const { ctx } = this;
    const { weight = 400, color = INK, align = "left", max = INNER, min = size } = o;
    let px = size;
    this.font(px, weight);
    while (px > min && ctx.measureText(s).width > max) this.font((px -= 2), weight);
    const out = fit(ctx, s, max);
    const width = ctx.measureText(out).width;
    if (this.draw) {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(out, x, y);
    }
    return width;
  }

  /** Velká částka: mezery a čárka jsou ve strojovém písmu na nadpis moc široké, proto se stahují. */
  amount(s: string, y: number) {
    const chars = Array.from(s);
    const step = (c: string) => (/\s/.test(c) ? 0.3 : c === "," ? 0.36 : 0.68);
    const units = chars.reduce((w, c) => w + step(c), 0);
    const px = Math.min(156, Math.floor(INNER / units));
    let x = X - px * 0.05;
    for (const c of chars) {
      this.text(c, x + (step(c) * px) / 2, y, px, { weight: 700, align: "center" });
      x += step(c) * px;
    }
  }

  /** Rozdělí text na nejvýš dva řádky; druhý se případně zkrátí. */
  wrap(s: string, size: number, weight: number, max: number): string[] {
    this.font(size, weight);
    if (this.ctx.measureText(s).width <= max) return [s];
    const words = s.split(" ");
    let n = 0;
    while (n < words.length && this.ctx.measureText(words.slice(0, n + 1).join(" ")).width <= max) n++;
    return n === 0 ? [s] : [words.slice(0, n).join(" "), words.slice(n).join(" ")];
  }

  /** Dvě silné čáry, jako součet na účtence. */
  bars(y: number) {
    if (!this.draw) return;
    this.ctx.fillStyle = INK;
    this.ctx.fillRect(X, y, INNER, 7);
    this.ctx.fillRect(X, y + 17, INNER, 7);
  }

  dashes(y: number) {
    if (!this.draw) return;
    this.ctx.fillStyle = INK;
    const step = INNER / 44;
    for (let i = 0; i < 44; i++) this.ctx.fillRect(X + i * step + step * 0.2, y, step * 0.6, 3);
  }
}

/** Název vlevo, částka vpravo, na společném účaří. */
function columns(pen: Pen, y: number, left: string, right: string, size: number, o: { weight?: number; color?: string; note?: string } = {}): number {
  const { weight = 400, color = INK, note = "" } = o;
  const priceW = pen.text(right, RIGHT, y, size, { weight, color, align: "right" });
  const noteW = note ? size * 2.4 : 0;
  const max = INNER - priceW - noteW - 32;
  const lines = pen.wrap(left, size, weight, max);
  let w = 0;
  lines.forEach((l, i) => {
    if (i > 0) y += Math.round(size * 1.35);
    w = pen.text(l, X, y, size, { weight, color, max });
  });
  if (note) pen.text(note, X + w + size * 0.6, y, size, { color: SOFT });
  return y;
}

function accountBlock(pen: Pen, y: number, account: Account): number {
  const mid = W / 2;
  y += 50;
  pen.text(formatAccount(account.iban), mid, y, 46, { weight: 700, align: "center", min: 26 });
  if (account.name) {
    y += 52;
    pen.text(account.name, mid, y, 30, { align: "center", min: 24 });
  }
  return y;
}

/** Písmo účtenky se načítá až tady; musí být hotové dřív, než se začne měřit. */
async function loadFont(text: string) {
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 32px "${MONO}"`, `${text} ěščřžýáíéúůďťň0123456789,…·×`))).catch(() => {});
}

async function render(texts: string, body: (pen: Pen) => number): Promise<Blob> {
  await loadFont(texts);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  const probe = canvas.getContext("2d");
  if (!probe) throw new Error("Canvas není k dispozici");
  const bottom = Math.round(body(new Pen(probe, false)));
  canvas.height = bottom + 150;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(PAPER_X, 0);
  ctx.lineTo(PAPER_X + PAPER_W, 0);
  ctx.lineTo(PAPER_X + PAPER_W, bottom + TOOTH / 2);
  for (let i = TEETH; i > 0; i--) {
    ctx.lineTo(PAPER_X + (i - 0.5) * TOOTH, bottom);
    ctx.lineTo(PAPER_X + (i - 1) * TOOTH, bottom + TOOTH / 2);
  }
  ctx.fill();
  const pen = new Pen(ctx, true);
  body(pen);
  const label = "uctenky.bmq.cz";
  const w = pen.text(label, W / 2 + 24, bottom + 104, 28, { weight: 700, align: "center" });
  mark(ctx, W / 2 + 24 - w / 2 - 50, bottom + 71, 1.7);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export obrázku selhal"))), "image/png"));
}

/** Malá značka: účtenka se znaménkem děleno, stejný tvar jako ikona aplikace. */
function mark(ctx: Ctx, x: number, y: number, k: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = PAPER;
  ctx.fill(new Path2D("M0 0H20V25.5L17.5 22.7L15 25.5L12.5 22.7L10 25.5L7.5 22.7L5 25.5L2.5 22.7L0 25.5Z"));
  ctx.fillStyle = INK;
  ctx.fillRect(4, 9.8, 12, 3.2);
  for (const cy of [5.7, 17.1]) { ctx.beginPath(); ctx.arc(10, cy, 2.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** Obchod a datum; když se nevejdou vedle sebe, jde datum pod obchod. */
function heading(pen: Pen, y: number, receipt: ReceiptData): number {
  const store = receipt.storeName || "Účtenka";
  const date = formatDate(receipt.date);
  const dateW = date ? pen.text(date, -9999, y, 28) : 0;
  const storeLines = pen.text(store, -9999, y, 28, { max: Infinity }) <= INNER * 1.2 ? [store] : pen.wrap(store, 28, 400, INNER);
  if (storeLines.length === 1 && pen.text(store, -9999, y, 28) + dateW + 40 <= INNER) {
    pen.text(store, X, y, 28);
    pen.text(date, RIGHT, y, 28, { align: "right" });
    return y;
  }
  storeLines.forEach((l, i) => pen.text(l, X, (y += i * 40), 28, { min: 22 }));
  if (date) pen.text(date, X, (y += 40), 28);
  return y;
}

/** Obrázek pro jednoho člověka: kolik platí, za co, kam. `spayd` jen když QR jde vytvořit. */
export function renderPersonPng({ receipt, people, index, account, spayd }: { receipt: ReceiptData; people: Person[]; index: number; account: Account | null; spayd: string | null }): Promise<Blob> {
  const s = summarize(receipt, people).summaries[index];
  const name = personLabel(s.person.name, index);
  const { currency } = receipt;
  const rate = isCzk(currency) ? undefined : receipt.rate;
  const koruny = rate && s.total > 0 ? payHalire(s.total, receipt) : null;
  return render([name, receipt.storeName, currency, account?.name, ...s.items.map((i) => i.item.name)].join(""), (pen) => {
    let y = heading(pen, 92, receipt);
    y += 112;
    pen.text(name, X, y, 52, { weight: 700, min: 34 });
    y += 164;
    pen.amount(formatCurrency(s.total, currency), y);
    if (rate && koruny !== null) pen.text(`${formatCurrency(koruny / 100)} · ${rateNote(rate, currency)}`, X, (y += 84), 36, { min: 24 });
    y += 56;
    pen.bars(y);
    y += 24 + 22;

    const shown = s.items.length > MAX_ITEMS ? s.items.slice(0, MAX_ITEMS - 1) : s.items;
    const cents = hasCents(s.items.map((i) => i.sharePrice));
    for (const { item, sharePrice, splitCount } of shown) {
      y += 50;
      y = columns(pen, y, item.name, formatCurrency(sharePrice, currency, cents), 30, { note: splitCount > 1 ? `1/${splitCount}` : "" });
    }
    const rest = s.items.slice(shown.length);
    if (rest.length > 0) {
      y += 50;
      y = columns(pen, y, `${rest.length < 5 ? "Další" : "Dalších"} ${plural(rest.length, "položka", "položky", "položek")}`, formatCurrency(rest.reduce((a, r) => a + Math.round(r.sharePrice * 100), 0) / 100, currency, cents), 30);
    }
    if (!account || s.total <= 0) return y + 64;

    y += 44;
    pen.dashes(y);
    y += 14;
    if (spayd) y += drawQr(pen.ctx, spayd, W / 2, Math.round(y), QR_TARGET, pen.draw) - 26;
    else y += 24;
    return accountBlock(pen, y, account) + 60;
  });
}

/** Společný obrázek: kdo kolik platí. */
export function renderPartyPng({ receipt, people, account }: { receipt: ReceiptData; people: Person[]; account: Account | null }): Promise<Blob> {
  const sum = summarize(receipt, people);
  const { currency } = receipt;
  const rate = isCzk(currency) ? undefined : receipt.rate;
  return render([receipt.storeName, currency, account?.name, ...people.map((p) => p.name)].join(""), (pen) => {
    let y = heading(pen, 92, receipt);
    y += 176;
    pen.amount(formatCurrency(receipt.total, currency), y);
    // Součet lidí se od účtenky liší jen zaokrouhlením na koruny.
    const notes = [sum.isMatch && sum.difference !== 0 && "zaokrouhleno", rate && rateNote(rate, currency)].filter(Boolean);
    if (notes.length > 0) pen.text(notes.join(" · "), X, (y += rate ? 74 : 52), 28, { color: SOFT });
    y += 56;
    pen.bars(y);
    y += 24 + 20;
    const cents = hasCents([...sum.summaries.map((s) => s.total), ...(sum.isMatch ? [] : [sum.difference])]);
    sum.summaries.forEach((s, i) => {
      y += 72;
      y = columns(pen, y, personLabel(s.person.name, i), formatCurrency(s.total, currency, cents), 44, { weight: 700 });
      const koruny = rate && s.total > 0 ? payHalire(s.total, receipt) : null;
      if (koruny) pen.text(formatCurrency(koruny / 100), RIGHT, (y += 44), 32, { color: SOFT, align: "right" });
    });
    if (!sum.isMatch) {
      y += 72;
      y = columns(pen, y, sum.difference > 0 ? "Zbývá rozdělit" : "Rozděleno navíc", formatCurrency(Math.abs(sum.difference), currency, cents), 34, { weight: 700, color: RED });
    }
    if (!account) return y + 72;
    y += 56;
    pen.dashes(y);
    return accountBlock(pen, y + 38, account) + 64;
  });
}

/** Samotný QR na uložení do telefonu. */
export async function renderQrPng(spayd: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const { size } = encode(spayd, { ecc: "M", border: 4 });
  canvas.width = canvas.height = size * 16;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas není k dispozici");
  drawQr(ctx, spayd, canvas.width / 2, 0, canvas.width, true);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export QR selhal"))), "image/png"));
}
