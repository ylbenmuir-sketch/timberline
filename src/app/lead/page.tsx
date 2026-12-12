import type { Metadata } from "next";
import { LeadFormPage } from "@/components/LeadForm";

export const metadata: Metadata = {
  title: "Request a tree quote · Ridgeway Tree & Land",
  description: "Send a photo of the tree and your address. Ridgeway Tree & Land will get right back to you.",
};

export default function LeadPage() {
  return <LeadFormPage />;
}
