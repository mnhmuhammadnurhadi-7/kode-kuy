import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./auth-styles.css";

export const metadata: Metadata = {
  title: "KodeKuy — Belajar Coding Sedikit demi Sedikit",
  description: "Teman belajar HTML harian yang ringan, seru, dan berbahasa Indonesia.",
  applicationName: "KodeKuy",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "KodeKuy" },
  icons: { icon: "/icon.svg", apple: "/icon-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
