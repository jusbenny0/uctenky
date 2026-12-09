/**
 * Zmenšení fotky účtenky v prohlížeči před odesláním (Z1, docs/PLAN-2026-12-09.md).
 *
 * Gemini stačí zhruba 1600 px na kratší straně. Zmenšuje se jen tehdy, kdy to
 * má smysl (fotka je větší než limit); výsledek se enkóduje jako JPEG 0,85.
 * Když dekódování selže (typicky HEIC bez podpory v daném prohlížeči), vrátí
 * se původní soubor beze změny a o rozhodnutí, zda jde odeslat, se postará
 * kontrola velikosti v `ReceiptUploader`.
 */

const SHORT_SIDE_MAX = 1600;
const LONG_SIDE_MAX = 3200;
const JPEG_QUALITY = 0.85;

export interface ResizeResult {
  file: File;
  resized: boolean;
}

export async function resizeImage(file: File): Promise<ResizeResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Dekódování selhalo (např. HEIC bez podpory). Pošle se originál.
    return { file, resized: false };
  }

  try {
    const { width, height } = bitmap;
    const shortSide = Math.min(width, height);
    const longSide = Math.max(width, height);
    const scale = Math.min(SHORT_SIDE_MAX / shortSide, LONG_SIDE_MAX / longSide, 1);

    if (scale >= 1) {
      // Fotka je už v limitu, zmenšování by jen zhoršilo kvalitu zbytečně.
      return { file, resized: false };
    }

    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { file, resized: false };
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob) return { file, resized: false };

    return { file: new File([blob], toJpegName(file.name), { type: "image/jpeg" }), resized: true };
  } finally {
    bitmap.close();
  }
}

function toJpegName(name: string): string {
  const withoutExt = name.replace(/\.[^./]+$/, "");
  return `${withoutExt || "uctenka"}.jpg`;
}
