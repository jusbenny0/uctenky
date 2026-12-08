"use client";

import React from "react";
import { Check, Camera, Users, Split, Calculator } from "lucide-react";
import { cn } from "@/lib/utils";
export type Step = "upload" | "people" | "assign" | "overview";
interface StepIndicatorProps { currentStep: Step; onStepClick: (step: Step) => void; hasReceipt: boolean; hasPeople: boolean; }
const steps: { id: Step; label: string; icon: React.ComponentType<{ className?: string }> }[] = [{ id: "upload", label: "Účtenka", icon: Camera }, { id: "people", label: "Lidé", icon: Users }, { id: "assign", label: "Položky", icon: Split }, { id: "overview", label: "Součet", icon: Calculator }];
export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep, onStepClick, hasReceipt, hasPeople }) => {
  const currentIndex = steps.findIndex((step) => step.id === currentStep);
  const canNavigateTo = (index: number) => index === 0 || (index === 1 && hasReceipt) || (index >= 2 && hasReceipt && hasPeople);
  return <nav aria-label="Postup rozpočítání" className="card px-3 py-3"><ol className="relative grid grid-cols-4 gap-1 sm:gap-2">{steps.map((step, index) => { const Icon = step.icon; const isCurrent = index === currentIndex; const isCompleted = index < currentIndex; const clickable = canNavigateTo(index); return <li key={step.id} className="relative z-10 flex"><button type="button" onClick={() => clickable && onStepClick(step.id)} disabled={!clickable} aria-current={isCurrent ? "step" : undefined} className={cn("touch-target flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold", isCurrent && "bg-[var(--accent)] text-white shadow-md shadow-[var(--accent)]/20", isCompleted && !isCurrent && "bg-[var(--accent-soft)] text-[var(--accent-strong)]", !isCurrent && !isCompleted && "text-[var(--ink-muted)]", !clickable && "cursor-not-allowed opacity-45")}>{isCompleted ? <Check className="h-4 w-4 stroke-[3]" /> : <Icon className="h-4 w-4" />}<span>{step.label}</span></button></li>; })}<div aria-hidden="true" className="absolute left-[12%] right-[12%] top-1/2 -z-0 h-0.5 -translate-y-1/2 bg-[var(--line)]" /><div aria-hidden="true" className="absolute left-[12%] top-1/2 -z-0 h-0.5 -translate-y-1/2 bg-[var(--accent)] transition-all duration-200" style={{ width: `${Math.max(0, currentIndex) * 25.3}%` }} /></ol></nav>;
};
