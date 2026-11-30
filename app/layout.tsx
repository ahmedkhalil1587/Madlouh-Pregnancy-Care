import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "بكج متابعة الحمل | MadlouhMed",
  description: "بكج إلكتروني ثنائي اللغة لمتابعة الحمل والزيارات والتحاليل لدى مجمع المدلوح الطبي",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" />
  </head><body>{children}</body></html>;
}
