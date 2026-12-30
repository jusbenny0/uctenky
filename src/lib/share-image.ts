import { encode } from "uqr";
import type { Account, Person, ReceiptData } from "@/types/receipt";
import { formatAccount } from "@/lib/account.mjs";
import { formatCurrency, formatDate, monograms, personLabel, plural, summarize } from "@/lib/utils";

/**
 * Obrázky ke sdílení. Vždy světlé, aby šel QR přečíst a obrázek vypadal u všech stejně.
 * Kreslí se dvakrát: poprvé jen na změření výšky, podruhé doopravdy.
 */
const W = 1080;
const CARD_X = 48;
const CARD_W = W - 2 * CARD_X;
const PAD = 72;
const X = CARD_X + PAD;
const RIGHT = W - X;
const INNER = RIGHT - X;
const RADIUS = 60;
const NOTCH = 26;
const QR_TARGET = 500;
const MAX_ITEMS = 12;

const BG = "#eceef2";
const CARD = "#ffffff";
const INK = "#000000";
const SOFT = "#66666c";
const LINE = "#dcdce1";
const FILL = "#ececf0";
const RED = "#cf1322";
const FONT = '-apple-system, BlinkMacSystemFont, "Inter", system-ui, "Segoe UI", Roboto, sans-serif';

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

  /** Napíše text, při nedostatku místa zmenší písmo až na `min` a pak zkrátí. Vrací šířku. */
  text(s: string, x: number, y: number, size: number, o: { weight?: number; color?: string; align?: CanvasTextAlign; max?: number; min?: number } = {}): number {
    const { ctx } = this;
    const { weight = 400, color = INK, align = "left", max = INNER, min = size } = o;
    const set = (px: number) => { ctx.font = `${weight} ${px}px ${FONT}`; ctx.letterSpacing = `${(-px * (px > 60 ? 0.03 : 0.012)).toFixed(2)}px`; };
    let px = size;
    set(px);
    while (px > min && ctx.measureText(s).width > max) set((px -= 2));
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

  avatar(text: string, cx: number, cy: number, r: number) {
    if (this.draw) {
      this.ctx.fillStyle = FILL;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, r, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.text(text, cx, cy + r * 0.29, Math.round(r * 0.8), { weight: 600, align: "center" });
  }

  line(y: number, from = X) {
    if (!this.draw) return;
    this.ctx.fillStyle = LINE;
    this.ctx.fillRect(from, y, RIGHT - from, 2);
  }

  /** Perforace přes celou kartu s výřezy po stranách, jako lístek ve Walletu. */
  tear(y: number) {
    if (!this.draw) return;
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.setLineDash([2, 14]);
    ctx.beginPath();
    ctx.moveTo(CARD_X + NOTCH + 20, y);
    ctx.lineTo(CARD_X + CARD_W - NOTCH - 20, y);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = BG;
    for (const x of [CARD_X, CARD_X + CARD_W]) {
      ctx.beginPath();
      ctx.arc(x, y, NOTCH, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function accountBlock(pen: Pen, y: number, account: Account): number {
  const mid = W / 2;
  y += 44;
  pen.text(formatAccount(account.iban), mid, y, 48, { weight: 600, align: "center", min: 30 });
  if (account.name) {
    y += 50;
    pen.text(account.name, mid, y, 34, { color: SOFT, align: "center" });
  }
  return y;
}

async function render(body: (pen: Pen) => number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  const probe = canvas.getContext("2d");
  if (!probe) throw new Error("Canvas není k dispozici");
  const cardBottom = Math.round(body(new Pen(probe, false)));
  canvas.height = cardBottom + 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, canvas.height);
  ctx.fillStyle = CARD;
  ctx.beginPath();
  ctx.roundRect(CARD_X, CARD_X, CARD_W, cardBottom - CARD_X, RADIUS);
  ctx.fill();
  const pen = new Pen(ctx, true);
  body(pen);
  pen.text("uctenky.bmq.cz", W / 2, cardBottom + 66, 28, { color: SOFT, align: "center" });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export obrázku selhal"))), "image/png"));
}

/** Obrázek pro jednoho člověka: kolik platí, za co, kam. `spayd` jen když QR jde vytvořit. */
export function renderPersonPng({ receipt, people, index, account, spayd }: { receipt: ReceiptData; people: Person[]; index: number; account: Account | null; spayd: string | null }): Promise<Blob> {
  const s = summarize(receipt, people).summaries[index];
  const mid = W / 2;
  return render((pen) => {
    let y = CARD_X + 72 + 60;
    pen.avatar(monograms(people)[index], mid, y, 60);
    y += 60 + 62;
    pen.text(personLabel(s.person.name, index), mid, y, 42, { weight: 500, align: "center" });
    y += 136;
    pen.text(formatCurrency(s.total, receipt.currency), mid, y, 128, { weight: 700, align: "center", min: 72 });
    y += 68;
    // Dlouhý název obchodu by datum uříznul, proto pak jde na vlastní řádek.
    const store = receipt.storeName || "Účtenka";
    const date = formatDate(receipt.date);
    const lines = date && store.length + date.length > 44 ? [store, date] : [[store, date].filter(Boolean).join(" · ")];
    lines.forEach((l, i) => pen.text(l, mid, (y += i * 48), 34, { color: SOFT, align: "center", min: 28 }));
    y += 56;

    const shown = s.items.length > MAX_ITEMS ? s.items.slice(0, MAX_ITEMS - 1) : s.items;
    shown.forEach(({ item, sharePrice, splitCount }, i) => {
      if (i > 0) pen.line(y);
      y += 54;
      const priceW = pen.text(formatCurrency(sharePrice, receipt.currency), RIGHT, y, 34, { align: "right" });
      const part = splitCount > 1 ? ` 1/${splitCount}` : "";
      const partW = part ? 70 : 0;
      const nameW = pen.text(item.name, X, y, 34, { max: INNER - priceW - partW - 36 });
      if (part) pen.text(part, X + nameW + 10, y, 28, { color: SOFT });
      y += 28;
    });
    const rest = s.items.slice(shown.length);
    if (rest.length > 0) {
      pen.line(y);
      y += 54;
      pen.text(formatCurrency(rest.reduce((a, r) => a + Math.round(r.sharePrice * 100), 0) / 100, receipt.currency), RIGHT, y, 34, { align: "right", color: SOFT });
      pen.text(`${rest.length < 5 ? "Další" : "Dalších"} ${plural(rest.length, "položka", "položky", "položek")}`, X, y, 34, { color: SOFT });
      y += 28;
    }
    if (!account || s.total <= 0) return y + 40;

    y += 44;
    pen.tear(y);
    y += 36;
    if (spayd) {
      const side = drawQr(pen.ctx, spayd, mid, Math.round(y), QR_TARGET, pen.draw);
      y += side + 14;
      pen.text("QR Platba", mid, y + 4, 28, { color: SOFT, align: "center" });
      y += 34;
    } else y += 30;
    return accountBlock(pen, y, account) + 64;
  });
}

/** Společný obrázek: kdo kolik platí. */
export function renderPartyPng({ receipt, people, account }: { receipt: ReceiptData; people: Person[]; account: Account | null }): Promise<Blob> {
  const sum = summarize(receipt, people);
  const short = monograms(people);
  const mid = W / 2;
  return render((pen) => {
    let y = CARD_X + 122;
    pen.text(receipt.storeName || "Účtenka", mid, y, 42, { weight: 500, align: "center", min: 34 });
    y += 134;
    pen.text(formatCurrency(receipt.total, receipt.currency), mid, y, 128, { weight: 700, align: "center", min: 72 });
    if (receipt.date) {
      y += 66;
      pen.text(formatDate(receipt.date), mid, y, 34, { color: SOFT, align: "center" });
    }
    y += 52;
    sum.summaries.forEach((s, i) => {
      if (i > 0) pen.line(y, X + 112);
      y += 62;
      pen.avatar(short[i], X + 42, y, 42);
      const w = pen.text(formatCurrency(s.total, receipt.currency), RIGHT, y + 14, 42, { weight: 600, align: "right" });
      pen.text(personLabel(s.person.name, i), X + 112, y + 14, 42, { max: INNER - 112 - w - 32 });
      y += 62;
    });
    if (!sum.isMatch) {
      pen.line(y);
      y += 68;
      const w = pen.text(formatCurrency(Math.abs(sum.difference), receipt.currency), RIGHT, y, 38, { weight: 600, color: RED, align: "right" });
      pen.text(sum.difference > 0 ? "Zbývá rozdělit" : "Rozděleno navíc", X, y, 38, { color: RED, max: INNER - w - 32 });
      y += 30;
    }
    if (!account) return y + 28;
    y += 36;
    pen.tear(y);
    return accountBlock(pen, y + 56, account) + 64;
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
