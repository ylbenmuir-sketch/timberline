import type { Metadata, Viewport } from "next";
import { SalesApp } from "@/components/SalesApp";

export const metadata: Metadata = {
  title: "Sales · ArborFleet",
  description: "The estimator's phone: today's stops, a walk-and-talk quoter with a pricing guardrail, open quotes and a ten-second walk-in lead form.",
};

// Full-bleed on iPhone: the pine header runs under the status bar and pads itself by the safe-area inset.
export const viewport: Viewport = {
  themeColor: "#0C2B1E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function SalesPage() {
  return <SalesApp />;
}
