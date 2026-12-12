import type { Metadata, Viewport } from "next";
import { CrewApp } from "@/components/CrewApp";

export const metadata: Metadata = {
  title: "Crew · ArborFleet",
  description: "The foreman's phone: today's route and load-out, the visual work order with the circled yard photo, and messages to the office and the homeowner. Works with no signal.",
};

// Full-bleed on iPhone: the pine header runs under the status bar and pads itself by the safe-area inset.
export const viewport: Viewport = {
  themeColor: "#0C2B1E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function CrewPage() {
  return <CrewApp />;
}
