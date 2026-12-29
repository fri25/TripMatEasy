import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/motion/Screen";
import { EmptyState } from "@/components/ui";
import { PaymentForm } from "./PaymentForm";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Paiement", robots: PRIVATE_PAGE };

export default function PaymentPage({ searchParams }: PageProps<"/paiement">) {
  return (
    <Screen>
      <Suspense fallback={<div className="bg-weave h-[210px] rounded-b-[36px]" />}>
        <Payment searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

async function Payment({ searchParams }: Pick<PageProps<"/paiement">, "searchParams">) {
  const { type, id } = await searchParams;
  if ((type !== "booking" && type !== "order" && type !== "group_booking") || typeof id !== "string") {
    return <div className="pt-10"><EmptyState>Rien à payer pour le moment.</EmptyState></div>;
  }
  // Next garde l'écran précédent en mémoire : sans clé, un autre achat afficherait le résultat du premier
  return <PaymentForm key={`${type}-${id}`} type={type} id={id} />;
}
