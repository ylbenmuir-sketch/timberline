import type { Metadata, Viewport } from "next";
import { CrewApp } from "@/components/CrewApp";

export const metadata: Metadata = {
  title: "Crew · ArborFleet",
  description: "The foreman's phone: today's job and route, the visual work order with the circled yard photo, the morning loadout, and messages to dispatch and the homeowner. Works with no signal.",
};

// Full-bleed on iPhone: the white top bar runs under the status bar and pads itself by the safe-area inset.
export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function CrewPage() {
  return <CrewApp />;
}
