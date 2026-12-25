import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ToastProvider } from "@/components/toast";

export const metadata: Metadata = {
  title: "دفتري الرقمي — محفظة وثائقك في مكان واحد",
  description:
   ,"تطبيق وطنية رقمي يجمع وثائق المواطن في بطاقة واحدة برمز QR، ويتيح تحققاً مؤقتاً بموافقة صريحة لمدة 15 دقيقة، وحجز المواعيد والطوابير عن بُعد.",
manifest: "/manifest.webmanifest",
};

const themeScript = `
try {
  var t = localStorage.getItem("daftari-theme");
  if (t === "dark" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    document.documentElement.setAttribute("data-theme", "dark");
  }
} catch (e) {}
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen">
        <ToastProvider>{children}</ToastProvider>
     <script
          dangerouslySetInnerHTML={{
            __html: `if ("serviceWorker" in navigator) { navigator.serviceWorker.register("/sw.js"); }`,
          }}
        /> </body>
    </html>
  );
}
