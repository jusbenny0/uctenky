import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/martian-mono/index.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Účtenky: rozpočítání nákupu",
  description: "Vyfoťte účtenku, přiřaďte položky lidem a pošlete jim, kolik kdo platí.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Účtenky" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#151617",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="cs" className="antialiased">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
