import { NextResponse } from "next/server";
import { createRates } from "@/lib/cnb.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const getRates = createRates();

/** Denní kurzy ČNB. Prohlížeč neposílá nic, ani měnu; vybere si ji sám. */
export async function GET() {
  const data = await getRates();
  if (!data) return NextResponse.json({ error: "Kurz se nepovedlo zjistit." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=1800" } });
}
