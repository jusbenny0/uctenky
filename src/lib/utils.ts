import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const personPalettes = [
  { bg: "bg-[#d9eee9] text-[#15534e] border-[#b7dcd4]", badge: "bg-[#087f78] text-white", ring: "ring-[#087f78]", activeBtn: "bg-[#087f78] text-white shadow-[#087f78]/20", lightBg: "bg-[#eaf6f2]" },
  { bg: "bg-[#e7e3f4] text-[#4d3d78] border-[#d0c8e8]", badge: "bg-[#7362a8] text-white", ring: "ring-[#7362a8]", activeBtn: "bg-[#7362a8] text-white shadow-[#7362a8]/20", lightBg: "bg-[#f1eef9]" },
  { bg: "bg-[#f8e5c9] text-[#7d4d18] border-[#eed0a5]", badge: "bg-[#c3832e] text-white", ring: "ring-[#c3832e]", activeBtn: "bg-[#c3832e] text-white shadow-[#c3832e]/20", lightBg: "bg-[#fff5e8]" },
  { bg: "bg-[#f3dadd] text-[#863e47] border-[#e9bcc3]", badge: "bg-[#bd5965] text-white", ring: "ring-[#bd5965]", activeBtn: "bg-[#bd5965] text-white shadow-[#bd5965]/20", lightBg: "bg-[#fff0f1]" },
  { bg: "bg-[#dce8f0] text-[#28546f] border-[#bfd5e2]", badge: "bg-[#4a89ab] text-white", ring: "ring-[#4a89ab]", activeBtn: "bg-[#4a89ab] text-white shadow-[#4a89ab]/20", lightBg: "bg-[#edf6fa]" },
];

export function getPersonColor(index: number) {
  return personPalettes[index % personPalettes.length];
}

export function formatCurrency(amount: number, currency = "Kč"): string {
  const rounded = Math.round(amount * 100) / 100;
  return `${rounded.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}
