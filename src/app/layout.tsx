import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://uctenky.bmq.cz"),
  title: "Účtenky",
  description: "Vyfoťte účtenku, rozdělte ji mezi lidi a pošlete jim, kolik mají zaplatit.",
  applicationName: "Účtenky",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Účtenky" },
  openGraph: { title: "Účtenky", description: "Vyfoťte účtenku, rozdělte ji mezi lidi a pošlete jim, kolik mají zaplatit.", locale: "cs_CZ", type: "website" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
