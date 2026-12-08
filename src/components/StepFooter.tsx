import type { ReactNode } from "react";

/** Spodní akční lišta kroku. Leží na pultu pod páskou, na mobilu přilepená ke spodku. */
export function StepFooter({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-3 mt-6 flex items-center gap-3 border-t border-pult-line bg-pult px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:px-0">
      {status && <div className="num min-w-0 flex-1 text-xs leading-snug text-pult-muted">{status}</div>}
      <div className={status ? "flex shrink-0 gap-2" : "flex w-full gap-2"}>{children}</div>
    </div>
  );
}
