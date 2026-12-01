import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ShipIntel — Delivery Risk & Logistics Intelligence",
    template: "%s | ShipIntel",
  },
  description:
    "Assess shipment delivery risks, explore historical logistics performance, and compare shipment scenarios with machine learning-powered insights.",
  openGraph: {
    title: "ShipIntel — Delivery Risk & Logistics Intelligence",
    description:
      "Assess shipment delivery risks, explore historical logistics performance, and compare shipment scenarios with machine learning-powered insights.",
    type: "website",
    siteName: "ShipIntel",
  },
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-slate-50 text-slate-900 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
