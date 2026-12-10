import type { Person, ReceiptData } from "@/types/receipt";
import { formatCurrency, personLabel, personLetter, summarize } from "@/lib/utils";

type Summary = ReturnType<typeof summarize>;

/** Text razítka: stejný v UI i na obrázku. */
export function stampText(s: Pick<Summary, "isMatch" | "unassignedCount" | "difference">, currency: string): string {
  if (s.isMatch) return "Všechno rozděleno";
  if (s.unassignedCount > 0) {
    const n = s.unassignedCount;
    return `Nerozděleno: ${n} ${n === 1 ? "položka" : n < 5 ? "položky" : "položek"}`;
  }
  return `Nesedí o ${formatCurrency(Math.abs(s.difference), currency)}`;
}

const W = 1080;
const PULT = "#151617";
const PULT_EDGE = "#2b2d2f";
const PAPER = "#eef0ec";
const INK = "#1b1c1e";
const INK_SOFT = "#5b5e62";
const RULE = "#b4b7b3";
const RED = "#c4301c";

const SANS = '"Anybody Variable", sans-serif';
const MONO = '"Martian Mono Variable", monospace';

const PAPER_X = 80;
const PAPER_W = W - 2 * PAPER_X;
const PAD = 64;
const INNER_X = PAPER_X + PAD;
const INNER_W = PAPER_W - 2 * PAD;
const TOOTH_W = 14;
const TOOTH_H = 10;

/** Zkrátí text na danou šířku a přidá …. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid).trimEnd() + "…").width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + "…";
}

function dots(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string) {
  ctx.fillStyle = color;
  for (let x = x1; x < x2; x += 8) ctx.fillRect(x, y, 2, 2);
}

function hline(ctx: CanvasRenderingContext2D, y: number, color: string, width: number, dash: number[] = []) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(INNER_X, y);
  ctx.lineTo(INNER_X + INNER_W, y);
  ctx.stroke();
  ctx.restore();
}

function paperPath(ctx: CanvasRenderingContext2D, top: number, bottom: number) {
  const x0 = PAPER_X;
  const x1 = PAPER_X + PAPER_W;
  const teeth = Math.round(PAPER_W / TOOTH_W);
  const step = PAPER_W / teeth;
  ctx.beginPath();
  ctx.moveTo(x0, top + TOOTH_H);
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(x0 + step * (i + 0.5), top);
    ctx.lineTo(x0 + step * (i + 1), top + TOOTH_H);
  }
  ctx.lineTo(x1, bottom - TOOTH_H);
  for (let i = teeth - 1; i >= 0; i--) {
    ctx.lineTo(x0 + step * (i + 0.5), bottom);
    ctx.lineTo(x0 + step * i, bottom - TOOTH_H);
  }
  ctx.closePath();
}

/** Nakreslí celé vyúčtování; vrací výšku obsahu. S `draw = false` jen měří. */
function layout(ctx: CanvasRenderingContext2D, receipt: ReceiptData, people: Person[], draw: boolean): number {
  const { currency, total } = receipt;
  const sum = summarize(receipt, people);
  const store = (receipt.storeName || "Účtenka").toUpperCase();
  const top = 40;
  let y = top + TOOTH_H + 72;

  const text = (s: string, x: number, baseline: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    if (draw) ctx.fillText(s, x, baseline);
  };

  // Hlavička: štítek, obchod, datum
  text("VYÚČTOVÁNÍ", W / 2, y, `500 22px ${MONO}`, INK_SOFT, "center");
  y += 70;
  let size = 60;
  ctx.font = `800 ${size}px ${SANS}`;
  while (size > 34 && ctx.measureText(store).width > INNER_W) {
    size -= 2;
    ctx.font = `800 ${size}px ${SANS}`;
  }
  text(fit(ctx, store, INNER_W), W / 2, y, `800 ${size}px ${SANS}`, INK, "center");
  if (receipt.date) {
    y += 46;
    text(receipt.date, W / 2, y, `400 26px ${MONO}`, INK_SOFT, "center");
  }

  // Dvojitá čára
  y += 40;
  if (draw) {
    hline(ctx, y, INK, 3);
    hline(ctx, y + 9, INK, 3);
  }
  y += 9 + 56;

  // Lidé
  const BOX = 56;
  for (const s of sum.summaries) {
    const amount = formatCurrency(s.total, currency);
    ctx.font = `600 38px ${MONO}`;
    const amountW = ctx.measureText(amount).width;
    const nameX = INNER_X + BOX + 20;
    const nameMax = INNER_W - BOX - 20 - amountW - 40;
    ctx.font = `700 40px ${SANS}`;
    const name = fit(ctx, personLabel(s.person.name, s.index), nameMax);
    const nameW = ctx.measureText(name).width;
    const base = y;

    if (draw) {
      ctx.fillStyle = INK;
      ctx.fillRect(INNER_X, base - 40, BOX, BOX);
    }
    text(personLetter(s.index), INNER_X + BOX / 2, base - 40 + 38, `600 28px ${MONO}`, PAPER, "center");
    text(name, nameX, base, `700 40px ${SANS}`, INK);
    text(amount, INNER_X + INNER_W, base, `600 38px ${MONO}`, INK, "right");
    if (draw) dots(ctx, nameX + nameW + 14, INNER_X + INNER_W - amountW - 14, base - 4, INK_SOFT);

    y = base + 18;
    const itemX = nameX;
    const itemRight = INNER_X + INNER_W;
    if (s.items.length === 0) {
      y += 24;
      text("nic nepřiřazeno", itemX, y, `400 22px ${MONO}`, INK_SOFT);
      y += 10;
    } else {
      for (const { item, sharePrice, splitCount } of s.items) {
        y += 36;
        const price = formatCurrency(sharePrice, currency);
        const frac = splitCount > 1 ? `1/${splitCount}` : "";
        ctx.font = `400 22px ${MONO}`;
        const priceW = ctx.measureText(price).width;
        const fracW = frac ? ctx.measureText(frac).width + 14 : 0;
        const nm = fit(ctx, item.name, itemRight - itemX - priceW - fracW - 30);
        const nmW = ctx.measureText(nm).width;
        text(nm, itemX, y, `400 22px ${MONO}`, INK_SOFT);
        if (frac) text(frac, itemX + nmW + 14, y, `400 22px ${MONO}`, INK_SOFT);
        text(price, itemRight, y, `400 22px ${MONO}`, INK_SOFT, "right");
        if (draw) dots(ctx, itemX + nmW + fracW + 12, itemRight - priceW - 12, y - 3, RULE);
      }
    }
    y += 76;
  }

  // Čárkovaná čára a součty
  y -= 30;
  if (draw) hline(ctx, y, INK_SOFT, 2, [10, 8]);
  y += 54;

  const row = (label: string, value: string, font: string, color: string) => {
    ctx.font = font;
    const vw = ctx.measureText(value).width;
    const lw = ctx.measureText(label).width;
    text(label, INNER_X, y, font, color);
    text(value, INNER_X + INNER_W, y, font, color, "right");
    if (draw) dots(ctx, INNER_X + lw + 14, INNER_X + INNER_W - vw - 14, y - 4, RULE);
    y += 44;
  };
  row("Rozděleno", formatCurrency(sum.assigned, currency), `400 28px ${MONO}`, INK);
  row("Na účtence", formatCurrency(total, currency), `600 28px ${MONO}`, INK);
  if (!sum.isMatch) {
    row(sum.difference > 0 ? "Chybí rozdělit" : "Rozděleno navíc", formatCurrency(Math.abs(sum.difference), currency), `400 28px ${MONO}`, RED);
  }

  // Razítko
  y += 36;
  const stamp = stampText(sum, currency).toUpperCase();
  let sf = 34;
  ctx.font = `700 ${sf}px ${SANS}`;
  while (sf > 20 && ctx.measureText(stamp).width > INNER_W - 100) {
    sf -= 2;
    ctx.font = `700 ${sf}px ${SANS}`;
  }
  const label = fit(ctx, stamp, INNER_W - 100);
  const tw = ctx.measureText(label).width;
  const bw = tw + 72;
  const bh = sf + 52;
  const cy = y + bh / 2 + 10;
  if (draw) {
    const color = sum.isMatch ? INK : RED;
    ctx.save();
    ctx.translate(W / 2, cy);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.restore();
  }
  if (draw) {
    ctx.save();
    ctx.translate(W / 2, cy);
    ctx.rotate((-4 * Math.PI) / 180);
    text(label, 0, sf * 0.36, `700 ${sf}px ${SANS}`, sum.isMatch ? INK : RED, "center");
    ctx.restore();
  }
  y += bh + 90;

  text("uctenky.bmq.cz", W / 2, y, `400 20px ${MONO}`, INK_SOFT, "center");
  y += 56;

  const paperBottom = y;
  return paperBottom + 40;
}

export async function renderBillPng({ receipt, people }: { receipt: ReceiptData; people: Person[] }): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load('700 40px "Anybody Variable"'),
      document.fonts.load('800 40px "Anybody Variable"'),
      document.fonts.load('400 24px "Martian Mono Variable"'),
      document.fonts.load('600 24px "Martian Mono Variable"'),
    ]);
    await document.fonts.ready;
  } catch {
    /* fonty nejsou k dispozici, použijí se náhradní */
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 2000;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas není k dispozici");

  const height = layout(ctx, receipt, people, false);
  canvas.height = height;
  const c = canvas.getContext("2d")!;

  c.fillStyle = PULT;
  c.fillRect(0, 0, W, height);
  c.strokeStyle = PULT_EDGE;
  c.lineWidth = 2;
  c.strokeRect(12, 12, W - 24, height - 24);

  paperPath(c, 40, height - 40);
  c.save();
  c.shadowColor = "rgba(0,0,0,0.5)";
  c.shadowBlur = 24;
  c.shadowOffsetY = 6;
  c.fillStyle = PAPER;
  c.fill();
  c.restore();

  layout(c, receipt, people, true);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export obrázku selhal"))), "image/png");
  });
}
