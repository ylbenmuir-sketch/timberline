import type { Metadata } from "next";
import { CrewApp } from "@/components/CrewApp";

export const metadata: Metadata = {
  title: "Crew · Ridgeway Tree & Land",
  description: "Today's work order for the crew: site alerts, tree pins, the tailgate check and the after photo. Works with no signal.",
};

export default function CrewPage() {
  return <CrewApp />;
}
