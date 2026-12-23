import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderTracker } from "./OrderTracker";

export const metadata: Metadata = { title: "Ma commande" };

/** Suivi d'une commande à emporter : numéro de retrait et statut en temps réel, lisible hors ligne. */
export default function OrderPage({ params }: PageProps<"/commandes/[id]">) {
  return (
    <Suspense fallback={<div className="h-56 bg-forest" />}>
      <Tracker params={params} />
    </Suspense>
  );
}

async function Tracker({ params }: Pick<PageProps<"/commandes/[id]">, "params">) {
  const { id } = await params;
  return <OrderTracker id={id} />;
}
