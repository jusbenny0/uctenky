import type { Metadata } from "next";
import { PaymentView } from "@/components/PaymentView";

export const metadata: Metadata = {
  title: "Platba",
  description: "Údaje k platbě.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default function PaymentPage() {
  return <PaymentView />;
}
