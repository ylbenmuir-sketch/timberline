import type { Metadata } from "next";
import { SalesApp } from "@/components/SalesApp";

export const metadata: Metadata = {
  title: "Sales · ArborFleet",
  description: "The estimator's phone: today's stops, a walk-and-talk quoter with a pricing guardrail, open quotes and a ten-second walk-in lead form.",
};

export default function SalesPage() {
  return <SalesApp />;
}
