import { useSyncExternalStore } from "react";

const never = () => () => {};
let canShare: boolean | undefined;
const checkShare = () => (canShare ??= Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] })));

/** Umí tenhle prohlížeč systémové sdílení obrázku? Na serveru a při hydrataci vždy ne. */
export const useCanShareFiles = () => useSyncExternalStore(never, checkShare, () => false);

export function slug(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ucet";
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Otevře systémové sdílení. Zavření bez odeslání není chyba. Vrací false, když sdílet nejde. */
export async function share(data: ShareData): Promise<boolean> {
  try {
    await navigator.share(data);
    return true;
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError";
  }
}
