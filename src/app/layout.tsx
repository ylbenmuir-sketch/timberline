import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ArborFleet · Ridgeway Tree & Land",
  description: "Operations command center for tree service companies: quotes, crews, iron, invoicing and real job profit.",
};

export const viewport: Viewport = {
  themeColor: "#0C2B1E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${interTight.variable} h-full antialiased`}>
      <body className="h-full">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
