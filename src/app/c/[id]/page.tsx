import { Suspense } from "react";
import type { Metadata } from "next";
import { ClientHub } from "@/components/ClientHub";

export const metadata: Metadata = {
  title: "Your tree work · Ridgeway Tree & Land",
  description: "Your proposal, schedule, invoice and photos from Ridgeway Tree & Land.",
};

export default function ClientLinkPage({ params }: PageProps<"/c/[id]">) {
  return (
    <Suspense fallback={<div className="h-dvh bg-canvas" />}>
      {params.then(({ id }) => (
        <ClientHub id={id} />
      ))}
    </Suspense>
  );
}
