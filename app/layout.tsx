import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LocaleProvider } from "@/components/LocaleProvider";
import { SoundProvider } from "@/components/Sound";
import { Pwa } from "@/components/Pwa";

export const metadata: Metadata = {
  title: "LAABHA · العبها — مسابقة فرق أونلاين",
  description: "مسابقة فرق جماعية أونلاين — فريقان، 40 تصنيفًا، 640 سؤالًا، ولعب على جهاز واحد.",
  manifest: "/manifest.webmanifest",
  applicationName: "العبها",
  appleWebApp: { capable: true, title: "العبها", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#160B3A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
          <Pwa />
        </LocaleProvider>
      </body>
    </html>
  );
}
