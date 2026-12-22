import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LocaleProvider } from "@/components/LocaleProvider";
import { SoundProvider } from "@/components/Sound";

export const metadata: Metadata = {
  title: "LAABHA · العبها — مسابقة فرق أونلاين",
  description: "مسابقة فرق جماعية ثنائية اللغة — غرف خاصة برمز، فريقان، 6 تصنيفات × 6 أسئلة.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "LAABHA", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#160B3A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen antialiased">
        <LocaleProvider>
          <SoundProvider>{children}</SoundProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
