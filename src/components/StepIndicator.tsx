"use client";

import { cn } from "@/lib/utils";

export type Step = "upload" | "people" | "assign" | "overview";

export const STEPS: { id: Step; label: string }[] = [
  { id: "upload", label: "Účtenka" },
  { id: "people", label: "Lidé" },
  { id: "assign", label: "Položky" },
  { id: "overview", label: "Vyúčtování" },
];

interface StepIndicatorProps {
  currentStep: Step;
  onStepClick: (step: Step) => void;
  hasReceipt: boolean;
}

/** Postup jako řádek textu na pultu (mobil) nebo svislý seznam (desktop). Žádné dlaždice. */
export function StepIndicator({ currentStep, onStepClick, hasReceipt }: StepIndicatorProps) {
  const currentIndex = STEPS.findIndex((s) => s.id === currentStep);
  return (
    <nav aria-label="Postup">
      <ol className="flex gap-x-4 gap-y-1 overflow-x-auto lg:flex-col lg:gap-0">
        {STEPS.map((step, index) => {
          const isCurrent = index === currentIndex;
          const enabled = index === 0 || hasReceipt;
          return (
            <li key={step.id} className="shrink-0">
              <button
                type="button"
                onClick={() => enabled && onStepClick(step.id)}
                disabled={!enabled}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "label flex min-h-11 items-center gap-2 text-pult-muted transition-colors lg:min-h-12 lg:w-full lg:border-t lg:border-pult-line lg:text-sm",
                  isCurrent && "text-pult-ink",
                  enabled && !isCurrent && "hover:text-pult-ink",
                  !enabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span className="num" aria-hidden="true">{index + 1}</span>
                <span className={cn(isCurrent && "underline decoration-red decoration-2 underline-offset-[6px]")}>{step.label}</span>
                {index < currentIndex && <span className="sr-only">(hotovo)</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
