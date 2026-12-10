import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/ui";
import { PaymentForm } from "./PaymentForm";

export const metadata: Metadata = { title: "Paiement" };

export default function PaymentPage({ searchParams }: PageProps<"/paiement">) {
  return (
    <Suspense fallback={<div className="h-40 bg-forest" />}>
      <Payment searchParams={searchParams} />
    </Suspense>
  );
}

async function Payment({ searchParams }: Pick<PageProps<"/paiement">, "searchParams">) {
  const { type, id } = await searchParams;
  if ((type !== "booking" && type !== "order" && type !== "group_booking") || typeof id !== "string") {
    return <div className="pt-10"><EmptyState>Rien à payer pour le moment.</EmptyState></div>;
  }
  return <PaymentForm type={type} id={id} />;
}
